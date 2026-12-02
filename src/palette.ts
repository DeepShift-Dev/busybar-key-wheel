// Colours: every wheel position has its own hue, so neighbours look related, and a few grays with a meaning each.
import type { Key } from "./keys.ts";

// Text: white for what matters, then softer for labels and help.
export const WHITE = "#FFFFFFFF";
export const SOFT = "#FFFFFFB0";
export const DIM = "#FFFFFF70";
export const FAINT = "#FFFFFF38";

/** How bright the front wheel's unlit keys are, 0-1: there, but well behind the lit ones. */
export const UNLIT_LEVEL = 0.3;

// The back display is gray: the playing key white, its mixes mid gray, the rest dark, the numbers between.
export const BACK_PLAYING = "#FFFFFF";
export const BACK_LIT = "#909090";
export const BACK_UNLIT = "#2C2C2C";
export const BACK_NUMBERS = "#9A9A9A";

/** The move signs: bright for the page showing, dimmer for the other page's moves on the back display. */
export const SIGN_ON = "#8C8C8C";
export const SIGN_OFF = "#606060";

type Rgb = readonly [number, number, number];

function hex(v: number): string {
  const s = Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).toUpperCase();
  return s.length < 2 ? `0${s}` : s;
}

/** Hue in degrees, saturation and value 0-1, as red, green and blue 0-1. */
function hsv(h: number, s: number, v: number): Rgb {
  const f = (n: number): number => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return [f(5), f(3), f(1)];
}

/** Minor keys are saturated, major keys pale, so the two rings read apart. */
const MINOR_SATURATION = 0.95;
const MAJOR_SATURATION = 0.45;
/** Blues and violets (hues 210-300) are dark on LEDs: they are paled by this much so their text stays readable. */
const BLUE_LIFT = 0.35;

/** The colour of position `n` (1-12): its hue steps 30 degrees round the wheel, so neighbours look related. */
function tone(n: number, minor: boolean): Rgb {
  const hue = (n - 1) * 30;
  const lift = hue >= 210 && hue <= 300 ? BLUE_LIFT : 0;
  return minor ? hsv(hue, MINOR_SATURATION - lift, 1) : hsv(hue, MAJOR_SATURATION - lift / 2, 1);
}

/** The 24 keys' colours: 0-11 the minor keys of positions 1-12, 12-23 the major ones. */
const TONES: readonly Rgb[] = [
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => tone(n, true)),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => tone(n, false)),
];

/** A key's place among the 24: 0-11 minor, 12-23 major. */
export function keyIndex(key: Key): number {
  return key.n - 1 + (key.letter === "B" ? 12 : 0);
}

/** The color of the key at this place, dimmed to `level` (0-1), as #RRGGBB. */
export function tint(index: number, level: number): string {
  const [r, g, b] = TONES[index];
  return `#${hex(r * level)}${hex(g * level)}${hex(b * level)}`;
}

/** The key's color: the position's hue, full for minor and pale for major. */
export function keyColor(key: Key): string {
  return `${tint(keyIndex(key), 1)}FF`;
}
