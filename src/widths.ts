// How wide a text comes out on the display, for the few characters key names, tempos and labels are made of.
// The numbers are the fonts' own advances, measured once with busy-lib's textWidth: a table this small saves the
// 9 KiB of heap each of the library's full font maps would take.

const SMALL: Record<string, number> = {
  "0": 4, "1": 3, "2": 4, "3": 4, "4": 4, "5": 4, "6": 4, "7": 4, "8": 4, "9": 4,
  A: 5, B: 5, C: 5, D: 5, E: 5, F: 5, G: 5, "#": 6, b: 4, m: 6, d: 4, "-": 3,
};

const BOLD: Record<string, number> = {
  "0": 7, "1": 7, "2": 7, "3": 7, "4": 7, "5": 7, "6": 7, "7": 7, "8": 7, "9": 7,
  A: 7, B: 7, C: 7, D: 7, E: 6, F: 6, G: 7, "#": 8, b: 6, m: 8, d: 6, "-": 4,
};

/** The labels, in the tiny font. */
export const LABEL_WIDTH = { MIX: 14, BPM: 14, BOOST: 22, RANGE: 22 } as const;

function width(text: string, table: Record<string, number>, fallback: number): number {
  let sum = 0;
  for (let i = 0; i < text.length; i += 1) sum += table[text[i]] ?? fallback;
  return sum;
}

/** Width in px of a key name or a tempo in the small font. */
export function smallWidth(text: string): number {
  return width(text, SMALL, 5);
}

/** Width in px of a key name or a tempo in the bold font. */
export function boldWidth(text: string): number {
  return width(text, BOLD, 7);
}
