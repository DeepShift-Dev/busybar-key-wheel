#!/usr/bin/env python3
"""
Draws Key Wheel's animation: src/animations/spin.anim, played over the 16x16 wheel of the front display.

    python3 tools/make_art.py [--sheet <picture.png>]
    python3 tools/make_art.py --icons

With --icons it draws only the app icons, the key wheel: src/appmeta/icon_front_8x8.png (a ring of four key
colours) and icon_back_11x11.png (the same ring in one grey, #888888).

Its sections:

    cw, ccw   a white spark runs once round the outer ring, clockwise or the other way (the wheel was turned)
    swap      a glow passes from one ring to the other (minor and major were swapped)

Each section has a twin of the same frames (cw2, ccw2, swap2): the app names the twin to play a section again.
Every frame is computed here, and every section ends on an empty frame, so nothing stays over the wheel.

The frames are packed with the BUSY Bar firmware's own encoder (scripts/seq2anim.py of
github.com/busy-app/busybar-firmware), so the script needs those scripts and Pillow:

    BUSY_FIRMWARE_SCRIPTS=<path to busybar-firmware/scripts> python3 tools/make_art.py
"""

import json
import math
import os
import sys
import tempfile
import types
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
APP = HERE.parent
ENCODER = Path(os.environ.get("BUSY_FIRMWARE_SCRIPTS", APP.parent / ".tools/firmware-encoder/scripts"))
OUT = APP / "src/animations/spin.anim"

FPS = 25
SIZE = 16
MID = (SIZE - 1) / 2
# The rings of the front display's wheel, as in src/wheel.ts.
MAJOR = (6.3, 7.9)
MINOR = (2.0, 4.4)

SWEEP_FRAMES = 8
TAIL_DEGREES = 110


def ring_pixels(ring):
    """Every pixel of a ring, with its angle in degrees clockwise from twelve o'clock."""
    found = []
    for y in range(SIZE):
        for x in range(SIZE):
            dx, dy = x - MID, y - MID
            if ring[0] <= math.hypot(dx, dy) <= ring[1]:
                found.append((x, y, math.degrees(math.atan2(dx, -dy)) % 360))
    return found


def empty():
    return Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))


def sweep(direction):
    """A spark that runs once round the outer ring and fades as it goes."""
    frames = []
    for t in range(SWEEP_FRAMES):
        frame = empty()
        head = direction * 360 * (t + 1) / SWEEP_FRAMES
        fade = 1 - t / SWEEP_FRAMES
        for x, y, angle in ring_pixels(MAJOR):
            behind = (direction * (head - angle)) % 360
            if behind < TAIL_DEGREES:
                frame.putpixel((x, y), (255, 255, 255, round(230 * fade * (1 - behind / TAIL_DEGREES))))
        frames.append(frame)
    frames.append(empty())
    return frames


def glow():
    """A glow on the inner ring, then on both, then on the outer one."""
    frames = []
    for inner, outer in ((200, 0), (150, 110), (60, 190), (0, 110)):
        frame = empty()
        for ring, alpha in ((MINOR, inner), (MAJOR, outer)):
            if alpha:
                for x, y, _ in ring_pixels(ring):
                    frame.putpixel((x, y), (255, 255, 255, alpha))
        frames.append(frame)
    frames.append(empty())
    return frames


# The app icons: the key wheel itself, a ring of the wheel's key colours round an empty centre.
ICON_FRONT = APP / "src/appmeta/icon_front_8x8.png"
ICON_BACK = APP / "src/appmeta/icon_back_11x11.png"
# Four keys of the wheel, each quarter lit from the top right: its light tone on the outside, its shade on the inside.
ICON_COLOURS = {
    "C": (32, 216, 232), "c": (20, 134, 144), "k": (26, 177, 190), "w": (110, 230, 240),   # cyan, top left
    "Y": (255, 204, 110), "y": (158, 109, 20),                                              # yellow, top right
    "P": (255, 61, 139), "p": (158, 38, 86), "q": (209, 50, 114), "r": (255, 129, 180),     # pink, bottom right
    "I": (88, 101, 209), "i": (66, 76, 158),                                                # indigo, bottom left
}
FRONT_WHEEL = (
    "..CwYY..",
    ".CCcyYY.",
    "CCc..yYY",
    "kc....yY",
    "Ii....pr",
    "IIi..pPP",
    ".IIipPP.",
    "..IIqP..",
)
# The back icon: the same wheel in BUSY's one grey, its ring and the centre dot.
BACK_GREY = (136, 136, 136, 255)
BACK_WHEEL = (
    "....###....",
    "..#######..",
    ".###...###.",
    ".##.....##.",
    "##.......##",
    "##...#...##",
    "##.......##",
    ".##.....##.",
    ".###...###.",
    "..#######..",
    "....###....",
)


def picture(rows, colour_of):
    img = Image.new("RGBA", (len(rows[0]), len(rows)), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            if c != ".":
                img.putpixel((x, y), colour_of(c))
    return img


def make_icons():
    picture(FRONT_WHEEL, lambda c: (*ICON_COLOURS[c], 255)).save(ICON_FRONT)
    picture(BACK_WHEEL, lambda c: BACK_GREY).save(ICON_BACK)
    print(f"{ICON_FRONT.relative_to(APP)}, {ICON_BACK.relative_to(APP)}: the key wheel")


def encoder():
    """The firmware's converter. Its command line part wants colorlog, which the converter itself does not use."""
    sys.modules.setdefault("colorlog", types.ModuleType("colorlog"))
    sys.path.insert(0, str(ENCODER))
    try:
        from seq2anim import BSBAnimConverter
    except ImportError as e:
        raise SystemExit(f"The firmware's encoder was not found in {ENCODER} ({e}). Set BUSY_FIRMWARE_SCRIPTS.")
    return BSBAnimConverter()


def main():
    args = sys.argv[1:]
    if "--icons" in args:
        make_icons()
        return
    frames, sections = [], []
    for name, part in (("cw", sweep(1)), ("ccw", sweep(-1)), ("swap", glow())):
        first = len(frames)
        frames += part
        sections.append({"name": name, "start": first, "end": len(frames) - 1})
        sections.append({"name": f"{name}2", "start": first, "end": len(frames) - 1})

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="key-wheel-art-") as tmp:
        folder = Path(tmp)
        for i, frame in enumerate(frames):
            frame.save(folder / f"frame_{i}.png")
        (folder / "meta.json").write_text(json.dumps({"fps": FPS, "color_mode": "argb8888", "sections": sections}))
        encoder().convert_dir(folder, OUT)
    print(f"{OUT.relative_to(APP)}: {len(frames)} frames, {OUT.stat().st_size} bytes")

    if "--sheet" in args and args.index("--sheet") + 1 < len(args):
        scale = 8
        sheet = Image.new("RGBA", (len(frames) * (SIZE + 1) * scale, SIZE * scale), (0, 0, 0, 255))
        for i, frame in enumerate(frames):
            sheet.alpha_composite(frame.resize((SIZE * scale, SIZE * scale), Image.NEAREST), (i * (SIZE + 1) * scale, 0))
        sheet.save(args[args.index("--sheet") + 1])


if __name__ == "__main__":
    main()
