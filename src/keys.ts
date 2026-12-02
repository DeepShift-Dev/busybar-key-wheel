// The harmonic mixing wheel: 12 positions, each with a minor key (A) and its relative major (B).
// One step clockwise is a fifth up, so neighbours share six of their seven notes.

export type Letter = "A" | "B";

/** A key on the wheel: position 1-12, A for minor, B for major. */
export interface Key {
  readonly n: number;
  readonly letter: Letter;
}

export type Notation = "alphanumeric" | "musical" | "numeric";

export type MoveId = "down" | "up" | "swap" | "boost" | "lift" | "diagonal";

/** A key that mixes with the current one, and the kind of move it is. */
export interface Move {
  readonly id: MoveId;
  readonly key: Key;
}

export interface MoveOptions {
  readonly boosts: boolean;
  readonly diagonal: boolean;
}

const MINOR = ["Abm", "Ebm", "Bbm", "Fm", "Cm", "Gm", "Dm", "Am", "Em", "Bm", "F#m", "Dbm"];
const MAJOR = ["B", "F#", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E"];

/** Wraps any integer onto the wheel's 1-12. */
function wrap(n: number): number {
  return ((((n - 1) % 12) + 12) % 12) + 1;
}

export function step(key: Key, by: number): Key {
  return { n: wrap(key.n + by), letter: key.letter };
}

export function swap(key: Key): Key {
  return { n: key.n, letter: key.letter === "A" ? "B" : "A" };
}

/**
 * The key's name in the chosen notation, three characters at most. The 1m/1d numbering counts from C major and
 * A minor, which sit at position 8 of the wheel: hence n - 7.
 */
export function keyName(key: Key, notation: Notation): string {
  if (notation === "musical") return (key.letter === "A" ? MINOR : MAJOR)[key.n - 1];
  if (notation === "numeric") return `${wrap(key.n - 7)}${key.letter === "A" ? "m" : "d"}`;
  return `${key.n}${key.letter}`;
}

/** A second name to show beside the main one: the musical name, or the wheel position when the main one is musical. */
export function otherName(key: Key, notation: Notation): string {
  return keyName(key, notation === "musical" ? "alphanumeric" : "musical");
}

/** The safe moves: one step either way and the minor/major swap. */
export function mixMoves(key: Key): Move[] {
  return [
    { id: "down", key: step(key, -1) },
    { id: "up", key: step(key, 1) },
    { id: "swap", key: swap(key) },
  ];
}

/**
 * The bolder moves, each only when it is switched on: two steps up and seven steps (one semitone up), which lift the
 * energy, and the diagonal.
 */
export function boostMoves(key: Key, options: MoveOptions): Move[] {
  const list: Move[] = [];
  if (options.boosts) {
    list.push({ id: "boost", key: step(key, 2) }, { id: "lift", key: step(key, 7) });
  }
  if (options.diagonal) {
    // Minor to the major one step up, major to the minor one step down.
    list.push({ id: "diagonal", key: swap(step(key, key.letter === "A" ? 1 : -1)) });
  }
  return list;
}
