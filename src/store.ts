// What the app remembers between launches: the playing track's key and tempo, and which hints were shown.
// Every write rewrites the bar's flash, so the app writes rarely; a failed read or write is reported, never thrown.
import type { Key } from "./keys.ts";
import { clampBpm } from "./tempo.ts";

export interface Track {
  key: Key;
  bpm: number;
}

/** The hints shown once each: the controls at the first launch, the BPM page's at the first visit to it. */
export type Hint = "hint" | "hint_bpm";

const TRACK = "track";

/** The track of a first launch: A minor at a house tempo. */
function firstTrack(): Track {
  return { key: { n: 8, letter: "A" }, bpm: 126 };
}

function report(err: unknown): void {
  console.error(`keywheel store: ${err instanceof Error ? err.message : String(err)}`);
}

/** The saved track, checked; the first launch's track when there is none or it does not make sense. */
export function loadTrack(): Track {
  try {
    const text = localStorage.getItem(TRACK);
    if (text === null) return firstTrack();
    // Saved as { n: position 1-12, l: "A" or "B", b: tempo }: short names, as every write rewrites the store.
    const saved = JSON.parse(text) as { n?: unknown; l?: unknown; b?: unknown };
    const n = Number(saved.n);
    const bpm = Number(saved.b);
    if (!Number.isInteger(n) || n < 1 || n > 12 || !Number.isFinite(bpm)) return firstTrack();
    return { key: { n, letter: saved.l === "B" ? "B" : "A" }, bpm: clampBpm(bpm) };
  } catch (err) {
    report(err);
    return firstTrack();
  }
}

export function saveTrack(track: Track): void {
  try {
    localStorage.setItem(TRACK, JSON.stringify({ n: track.key.n, l: track.key.letter, b: track.bpm }));
  } catch (err) {
    report(err);
  }
}

/** Whether this hint was shown already. Should storage fail, it counts as shown: better no hint than one every time. */
export function hintSeen(hint: Hint): boolean {
  try {
    return localStorage.getItem(hint) !== null;
  } catch (err) {
    report(err);
    return true;
  }
}

export function markHintSeen(hint: Hint): void {
  try {
    localStorage.setItem(hint, "1");
  } catch (err) {
    report(err);
  }
}
