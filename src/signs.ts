// The small signs drawn before each suggested key, so a move is told by its shape and not by colour alone.
import type { MoveId } from "./keys.ts";
import type { Element } from "./screen.ts";

/** 5 px tall, at most 5 px wide; '#' is lit. Arrows with full heads. */
const SIGNS: Record<MoveId, readonly string[]> = {
  down: ["..#..", "..#..", "#.#.#", ".###.", "..#.."],
  up: ["..#..", ".###.", "#.#.#", "..#..", "..#.."],
  // Two half-arrows, one each way: unlike the sharp, its middle row is empty.
  swap: ["...#.", "#####", ".....", "#####", ".#..."],
  boost: ["..#..", ".#.#.", "#.#.#", ".#.#.", "#...#"],
  lift: [".#.#.", "#####", ".#.#.", "#####", ".#.#."],
  diagonal: ["..###", "...##", "..#.#", ".#...", "#...."],
};

/** Narrower arrows, for the few lines of wide key names where the full ones leave no room (11A, 11B). */
const COMPACT: Record<MoveId, readonly string[]> = {
  ...SIGNS,
  down: [".#.", ".#.", ".#.", "###", ".#."],
  up: [".#.", "###", ".#.", ".#.", ".#."],
  boost: [".#.", "#.#", ".#.", "#.#", "..."],
  diagonal: [".###", "..##", ".#.#", "#...", "...."],
};

function rowsOf(move: MoveId, compact: boolean): readonly string[] {
  return (compact ? COMPACT : SIGNS)[move];
}

export function signWidth(move: MoveId, compact = false): number {
  return rowsOf(move, compact)[0].length;
}

/** The sign of a move as a picture element, in a gray given as #RRGGBB, its top left corner at x, y. */
export function sign(
  id: string,
  move: MoveId,
  x: number,
  y: number,
  color: string,
  display: "front" | "back",
  compact = false,
): Element {
  const rows = rowsOf(move, compact);
  const data = `! XPM2\n${rows[0].length} ${rows.length} 2 1\n. c none\n# c ${color}\n${rows.join("\n")}`;
  return { id, type: "xpmbitmap", display, data, x, y, align: "top_left" };
}
