// The wheel as a picture: the twelve positions laid out like the hours of a clock, the major keys on the outer ring
// and the minor keys on the inner one. The playing key is white, the keys that mix with it are lit, the rest faint.
//
// A picture is an XPM text in which each of the 24 keys has its own letter. The pixels are worked out once; from
// then on only the short list of colours changes.
import type { Key } from "./keys.ts";
import {
  BACK_LIT,
  BACK_NUMBERS,
  BACK_PLAYING,
  BACK_UNLIT,
  UNLIT_LEVEL,
  keyIndex,
  tint,
} from "./palette.ts";
import type { Element } from "./screen.ts";

/** The letter of each of the 24 keys in a picture: 0-11 minor, 12-23 major. */
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWX";
const NUMBER = "#";
const EMPTY = ".";

/** Each position covers 30 degrees of the circle, centred on its hour. */
const SEGMENT_DEGREES = 30;

/** The digits 0-9 for the back wheel's numbers, 3 px wide and 5 px tall, row after row. */
const DIGITS = [
  "####.##.##.####", ".#.##..#..#.###", "###..#####..###", "###..####..####", "#.##.####..#..#",
  "####..###..####", "####..####.####", "###..#..#..#..#", "####.#####.####", "####.####..####",
];
const DIGIT_WIDTH = 3;
const DIGIT_HEIGHT = 5;

interface Shape {
  readonly size: number;
  /** Inner and outer radius of the major keys' ring, then of the minor keys' ring. */
  readonly major: readonly [number, number];
  readonly minor: readonly [number, number];
  /**
   * How the rings are cut into keys. "even": each ring's pixels are dealt out in order round the clock, the same
   * number to every key (at 16 px, cutting by angle gives segments of unequal size). "angle": each pixel goes to the
   * hour its angle points at, with `gap` px left dark between segments.
   */
  readonly cut: "even" | "angle";
  readonly gap: number;
  /** The radius the positions' numbers are written at; 0 for none. */
  readonly numbers: number;
}

// The front rings hold 72 and 48 pixels: six for every major key and four for every minor one.
const FRONT: Shape = { size: 16, major: [6.3, 7.9], minor: [2.0, 4.4], cut: "even", gap: 0, numbers: 0 };
const BACK: Shape = { size: 56, major: [13.5, 21], minor: [5.5, 12], cut: "angle", gap: 1.6, numbers: 25 };

/** Degrees clockwise from twelve o'clock of the point dx, dy from the centre (y grows downwards). */
function angleOf(dx: number, dy: number): number {
  return ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
}

/** The letter of the key at this hour (0 is twelve o'clock) on the minor or major ring. */
function letterAt(hour: number, major: boolean): string {
  // Twelve o'clock is position 12, the last of the 0-11 run.
  return LETTERS[((hour + 11) % 12) + (major ? 12 : 0)];
}

/** Which ring a pixel this far from the centre is on, if any. */
function ringAt(shape: Shape, far: number): "major" | "minor" | null {
  if (far >= shape.major[0] && far <= shape.major[1]) return "major";
  if (far >= shape.minor[0] && far <= shape.minor[1]) return "minor";
  return null;
}

/** The pixels of the positions' numbers, as y * size + x. */
function numberPixels(shape: Shape): Record<number, boolean> {
  const inked: Record<number, boolean> = {};
  const mid = (shape.size - 1) / 2;
  for (let n = 1; n <= 12; n += 1) {
    const text = String(n);
    const width = text.length * (DIGIT_WIDTH + 1) - 1;
    const turn = (n * SEGMENT_DEGREES * Math.PI) / 180;
    const left = Math.round(mid + shape.numbers * Math.sin(turn) - (width - 1) / 2);
    const top = Math.round(mid - shape.numbers * Math.cos(turn) - DIGIT_HEIGHT / 2);
    for (let i = 0; i < text.length; i += 1) {
      const digit = DIGITS[Number(text[i])];
      for (let p = 0; p < DIGIT_WIDTH * DIGIT_HEIGHT; p += 1) {
        const x = left + i * (DIGIT_WIDTH + 1) + (p % DIGIT_WIDTH);
        const y = top + Math.floor(p / DIGIT_WIDTH);
        if (digit[p] === "#") inked[y * shape.size + x] = true;
      }
    }
  }
  return inked;
}

/** The rings cut by angle, with dark gaps of an even width between segments. Built a row at a time: memory is small. */
function cutByAngle(shape: Shape): string[] {
  const { size } = shape;
  const mid = (size - 1) / 2;
  const inked = shape.numbers > 0 ? numberPixels(shape) : {};
  const rows: string[] = [];
  for (let y = 0; y < size; y += 1) {
    let row = "";
    for (let x = 0; x < size; x += 1) {
      const dx = x - mid;
      const dy = y - mid;
      const far = Math.sqrt(dx * dx + dy * dy);
      const ring = ringAt(shape, far);
      let letter = inked[y * size + x] === true ? NUMBER : EMPTY;
      if (ring !== null) {
        const angle = angleOf(dx, dy);
        const hour = Math.floor((angle + SEGMENT_DEGREES / 2) / SEGMENT_DEGREES) % 12;
        // How far the pixel is from its segment's nearer edge, in px along the circle.
        const offCentre = Math.abs(((angle - hour * SEGMENT_DEGREES + 540) % 360) - 180);
        const toEdge = ((SEGMENT_DEGREES / 2 - offCentre) * Math.PI * far) / 180;
        if (toEdge >= shape.gap / 2) letter = letterAt(hour, ring === "major");
      }
      row += letter;
    }
    rows.push(row);
  }
  return rows;
}

/** The rings dealt out evenly: each ring's pixels in order round the clock, the same number to every key. */
function cutEvenly(shape: Shape): string[] {
  const { size } = shape;
  const mid = (size - 1) / 2;
  const cells: string[] = [];
  for (let i = 0; i < size * size; i += 1) cells.push(EMPTY);
  for (const ring of ["minor", "major"] as const) {
    const found: { at: number; angle: number; far: number }[] = [];
    for (let i = 0; i < size * size; i += 1) {
      const dx = (i % size) - mid;
      const dy = Math.floor(i / size) - mid;
      const far = Math.sqrt(dx * dx + dy * dy);
      if (ringAt(shape, far) === ring) found.push({ at: i, angle: angleOf(dx, dy), far });
    }
    found.sort((a, b) => a.angle - b.angle || a.far - b.far);
    const each = Math.floor(found.length / 12);
    // Twelve o'clock's share lies half on each side of the top.
    const lead = Math.floor(each / 2);
    found.forEach((pixel, j) => {
      const hour = Math.floor(((j + lead) % found.length) / each) % 12;
      cells[pixel.at] = letterAt(hour, ring === "major");
    });
  }
  const rows: string[] = [];
  for (let y = 0; y < size; y += 1) rows.push(cells.slice(y * size, (y + 1) * size).join(""));
  return rows;
}

/** The colours of the 24 keys, given which are lit and which one is playing (indexes as in palette.ts). */
type Colours = (lit: readonly boolean[], playing: number) => string[];

/**
 * A wheel that builds a new picture only when what it shows changes. Between changes it hands back the very same
 * element, for which screen.ts then sends nothing.
 */
function painter(shape: Shape, colours: Colours, place: (data: string) => Element): (playing: Key, mixes: readonly Key[]) => Element {
  let pixels = "";
  let shown = "";
  let element: Element | null = null;
  return (playing, mixes) => {
    const at = keyIndex(playing);
    const lit: boolean[] = [];
    for (let i = 0; i < 24; i += 1) lit.push(false);
    for (const key of mixes) lit[keyIndex(key)] = true;
    const what = `${at}:${lit.map((on) => (on ? "1" : "0")).join("")}`;
    if (element !== null && what === shown) return element;
    if (pixels === "") pixels = (shape.cut === "even" ? cutEvenly(shape) : cutByAngle(shape)).join("\n");
    const list = colours(lit, at);
    const numbered = shape.numbers > 0;
    let data = `! XPM2\n${shape.size} ${shape.size} ${numbered ? 26 : 25} 1\n${EMPTY} c none\n`;
    for (let i = 0; i < 24; i += 1) data += `${LETTERS[i]} c ${list[i]}\n`;
    if (numbered) data += `${NUMBER} c ${BACK_NUMBERS}\n`;
    shown = what;
    element = place(data + pixels);
    return element;
  };
}

/** The wheel of the front display, 16x16 in the keys' colours, at the top left. */
export const frontWheel = painter(
  FRONT,
  (lit, playing) => lit.map((on, i) => (i === playing ? "#FFFFFF" : tint(i, on ? 1 : UNLIT_LEVEL))),
  (data) => ({ id: "wheel", type: "xpmbitmap", data, x: 0, y: 0, align: "top_left" }),
);

/** Where the back display's wheel sits. */
export const BACK_WHEEL = { x: 2, y: 13, size: BACK.size };

/** The wheel of the back display, 56x56 in grays, with the positions' numbers round it. */
export const backWheel = painter(
  BACK,
  (lit, playing) => lit.map((on, i) => (i === playing ? BACK_PLAYING : on ? BACK_LIT : BACK_UNLIT)),
  (data) => ({ id: "b_wheel", type: "xpmbitmap", display: "back", data, x: BACK_WHEEL.x, y: BACK_WHEEL.y, align: "top_left" }),
);
