// Tempo arithmetic: which tracks can be pitched to the playing one, and tap tempo. Pure, so it can be tested.

const BPM_MIN = 40;
const BPM_MAX = 240;

export function clampBpm(bpm: number): number {
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm)));
}

/**
 * The slowest and fastest track that reaches `bpm` with the pitch fader within +/- `percent`.
 * A track at x BPM covers x(1 - p) to x(1 + p), so x must lie between bpm / (1 + p) and bpm / (1 - p).
 * Worked in whole numbers: 145 / 1.16 comes out a hair above 125 in floating point, which would round up to 126.
 */
export function reach(bpm: number, percent: number): { lo: number; hi: number } {
  return { lo: Math.ceil((bpm * 100) / (100 + percent)), hi: Math.floor((bpm * 100) / (100 - percent)) };
}

/**
 * How far a pitch fader moves a track before a deck without key lock has shifted its key a semitone:
 * 2^(1/12) - 1, which is 5.95%. Shown to one decimal.
 */
export const SEMITONE_PERCENT = 5.9;

/**
 * A turn of the wheel counts as fast once this many clicks in one direction land within this window: about ten
 * clicks a second, a brisk spin. Judged on a window rather than on each gap alone, one slow click does not break it.
 */
const FAST_WINDOW_MS = 400;
const FAST_CLICKS = 4;
/** On a fast turn the tempo moves in steps of this many BPM, landing on multiples of it. */
export const FAST_STEP = 5;

/** Tells fast turns from slow ones, click by click. */
export function createTurnSpeed(): { click(now: number, delta: number): boolean } {
  let times: number[] = [];
  let direction = 0;
  return {
    /** Records a click (delta +1 or -1) at `now` in ms; true when the turn is fast. */
    click(now: number, delta: number): boolean {
      if (delta !== direction) {
        times = [];
        direction = delta;
      }
      times.push(now);
      while (now - times[0] > FAST_WINDOW_MS) times.shift();
      return times.length >= FAST_CLICKS;
    },
  };
}

/** The tempo after one click: one BPM, or on a fast turn to the next multiple of 5 that way. */
export function tempoAfterClick(bpm: number, delta: number, fast: boolean): number {
  if (!fast) return clampBpm(bpm + delta);
  const snapped = (delta > 0 ? Math.floor : Math.ceil)(bpm / FAST_STEP) * FAST_STEP;
  return clampBpm(snapped + delta * FAST_STEP);
}

/** Taps further apart than this start a new count. */
const TAP_GAP_MS = 2000;
/** The newest taps the tempo is averaged over. */
const TAP_KEEP = 8;

/** Turns taps on the beat into a tempo. */
export function createTapper(): { tap(now: number): number | null; reset(): void } {
  let taps: number[] = [];
  return {
    /** Records a tap; gives the tempo once there are two or more, else null. */
    tap(now: number): number | null {
      if (taps.length > 0 && now - taps[taps.length - 1] > TAP_GAP_MS) taps = [];
      taps.push(now);
      if (taps.length > TAP_KEEP) taps.shift();
      if (taps.length < 2) return null;
      const beat = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
      return beat > 0 ? clampBpm(60000 / beat) : null;
    },
    reset(): void {
      taps = [];
    },
  };
}
