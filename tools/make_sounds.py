#!/usr/bin/env python3
"""
Makes Key Wheel's one sound: src/sounds/edge.snd.

    python3 tools/make_sounds.py

A .snd file is plain sound samples with no header: 16-bit signed, little-endian, one channel, 44100 a second (what
the BUSY Bar firmware's own converter writes). The sound is computed from a triangle wave and a sine; no samples.

  edge  a soft, low, round note (A3 over A2): a turn met the end of the tempo range (40 or 240 BPM)

It sits in the house "soft" range (loudest 100 ms between -24 and -17 dBFS); check it with
python3 .tools/sound_levels.py key-wheel from the project root.
"""

import math
import struct
from pathlib import Path

RATE = 44100
TAU = 2 * math.pi
OUT = Path(__file__).resolve().parent.parent / "src/sounds"
SECONDS = 0.09
PEAK = 0.36  # of full scale: sets the loudness; about -21 dBFS at its loudest 100 ms


def note(kind, hz, volume, decay, attack=0.004):
    out, phase = [], 0.0
    for i in range(int(RATE * SECONDS)):
        t = i / RATE
        phase = (phase + hz / RATE) % 1.0
        wave = 4 * abs(phase - 0.5) - 1 if kind == "tri" else math.sin(TAU * phase)
        out.append(volume * wave * min(1.0, t / attack) * math.exp(-t * decay))
    return out


def master(samples):
    """A short fade in and out (no clicks), then scaled to PEAK."""
    count = len(samples)
    fade_in, fade_out = int(RATE * 0.003), int(RATE * 0.012)
    out = list(samples)
    for i in range(fade_in):
        out[i] *= i / fade_in
    for i in range(fade_out):
        out[count - 1 - i] *= i / fade_out
    top = max(abs(x) for x in out) or 1.0
    return [x * PEAK / top for x in out]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    tri, sine = note("tri", 220, 0.8, 22.0), note("sine", 110, 0.4, 26.0)
    samples = master([a + b for a, b in zip(tri, sine)])
    data = b"".join(struct.pack("<h", int(x * 32767)) for x in samples)
    (OUT / "edge.snd").write_bytes(data)
    print(f"edge.snd: {round(len(samples) * 1000 / RATE)} ms")


if __name__ == "__main__":
    main()
