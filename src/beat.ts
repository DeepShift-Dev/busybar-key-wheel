// The BPM page's dot, beating in time with the tempo.
import { createTimer } from "./timer.ts";

/** How long the dot stays lit on each beat. */
const LIT_MS = 110;

/** Faster than this the dot lights on every other beat: nothing on the bar flashes more than three times a second. */
const MAX_PULSE_BPM = 180;

/** A timer that fires this close to a beat it was not meant for waits for the next one instead of beating twice. */
const EARLY_MS = 30;

export interface Beat {
  /** Starts beating, with a beat now. */
  start(now: number): void;
  stop(): void;
  readonly lit: boolean;
}

/** `bpm` gives the tempo as it is at each beat; `changed` is called whenever the dot lights or goes out. */
export function createBeat(bpm: () => number, changed: () => void): Beat {
  const next = createTimer();
  const dim = createTimer();
  let lit = false;
  let from = 0;

  const pulse = (): void => {
    lit = true;
    changed();
    dim.start(LIT_MS, () => {
      lit = false;
      changed();
    });
  };

  const wait = (): void => {
    const tempo = bpm();
    const period = (60000 / tempo) * Math.ceil(tempo / MAX_PULSE_BPM);
    let due = period - ((Date.now() - from) % period);
    if (due < EARLY_MS) due += period;
    next.start(due, () => {
      pulse();
      wait();
    });
  };

  const stop = (): void => {
    next.cancel();
    dim.cancel();
    lit = false;
  };

  return {
    start(now) {
      stop();
      from = now;
      pulse();
      wait();
    },
    stop,
    get lit() {
      return lit;
    },
  };
}
