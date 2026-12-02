// The app's settings, with the defaults used until the BUSY Bar answers.
import { loadValues } from "@shared/settings";
import { createTimer } from "./timer.ts";
import type { MoveOptions, Notation } from "./keys.ts";

export interface Config extends MoveOptions {
  readonly notation: Notation;
  /** The deck's pitch fader range, in percent either way. */
  readonly pitchRange: number;
  /** Whether the soft note at the ends of the tempo range plays. */
  readonly sounds: boolean;
  /** Whether the hint cards show only the first time, or at every launch. */
  readonly showTips: ShowTips;
}

export type ShowTips = "once" | "always";

export const DEFAULTS: Config = { notation: "alphanumeric", pitchRange: 6, boosts: true, diagonal: false, sounds: true, showTips: "once" };

const NOTATIONS: readonly string[] = ["alphanumeric", "musical", "numeric"];
const RANGES: readonly number[] = [6, 10, 16];

/** The settings as the BUSY Bar has them now; null when it did not answer. */
export async function loadConfig(): Promise<Config | null> {
  const values = await loadValues();
  if (values === null) return null;
  const notation = String(values.notation);
  const range = Number(values.pitch_range);
  return {
    notation: NOTATIONS.includes(notation) ? (notation as Notation) : DEFAULTS.notation,
    pitchRange: RANGES.includes(range) ? range : DEFAULTS.pitchRange,
    boosts: values.boosts !== false,
    diagonal: values.diagonal === true,
    sounds: values.sounds !== false,
    showTips: values.show_tips === "always" ? "always" : "once",
  };
}

export function sameConfig(a: Config, b: Config): boolean {
  return (
    a.notation === b.notation &&
    a.pitchRange === b.pitchRange &&
    a.boosts === b.boosts &&
    a.diagonal === b.diagonal &&
    a.sounds === b.sounds &&
    a.showTips === b.showTips
  );
}

/**
 * How often the settings are read again while the app runs. A change made in the BUSY Bar's web page then shows
 * within a few seconds; each read is one small request to the bar itself.
 */
const READ_EVERY_MS = 4000;

/** How long the start waits for the settings before going on with the defaults. */
const FIRST_WAIT_MS = 1500;

/**
 * Reads the settings now and every few seconds, and calls `use` with them at the start (or with the defaults, should
 * the bar be slow to answer) and again whenever they change; `fromBar` is false for the defaults. Returns the function
 * that stops it.
 */
export function watchConfig(use: (config: Config, fromBar: boolean) => void, report: (err: unknown) => void): () => void {
  const read = createTimer();
  const wait = createTimer();
  let current: Config | null = null;
  let stopped = false;

  const take = (config: Config, fromBar: boolean): void => {
    wait.cancel();
    if (current !== null && sameConfig(current, config)) return;
    current = config;
    use(config, fromBar);
  };

  const readNow = async (): Promise<void> => {
    try {
      const loaded = await loadConfig();
      if (!stopped && loaded !== null) take(loaded, true);
    } catch (err) {
      report(err);
    } finally {
      if (!stopped) read.start(READ_EVERY_MS, () => void readNow());
    }
  };

  wait.start(FIRST_WAIT_MS, () => {
    if (current === null) take(DEFAULTS, false);
  });
  void readNow();
  return () => {
    stopped = true;
    read.cancel();
    wait.cancel();
  };
}
