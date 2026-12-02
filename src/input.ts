// What a control means on the page that is showing. Pure, so the rules can be tested away from the bar.
import type { Page } from "./pages.ts";

/**
 * A control used: the wheel turned; Start, the page's own action (a minor/major swap, or a tap on the BPM page);
 * OK, the other page (`next`); Hold OK, to BPM and back (`jump`); Back.
 */
export type Intent =
  | { readonly kind: "turn"; readonly delta: number }
  | { readonly kind: "next" }
  | { readonly kind: "jump" }
  | { readonly kind: "swap" }
  | { readonly kind: "tap" }
  | { readonly kind: "back" };

/** The part of a BUSY Bar input event the app reads. */
export interface InputEvent {
  readonly key: "encoder" | "ok" | "start" | "back";
  readonly action: string;
  readonly delta?: number;
}

/**
 * A button sends press, then short (let go within 0.3 s) or long (held past it, followed by repeats), then release.
 * OK has a hold of its own: long is Hold OK, to the BPM page. Start and Back have none, so their short and long both
 * count as one use: a press held a moment too long is never lost. Press, repeat and release count for nothing, so a
 * release can never end a hint card that has just appeared. The one exception is the tap on the BPM page, which counts
 * on the way down: that is where the beat is.
 */
export function decode(event: InputEvent, page: Page): Intent | null {
  if (event.key === "encoder") return { kind: "turn", delta: event.delta ?? 0 };
  if (event.key === "start" && page === "bpm") return event.action === "press" ? { kind: "tap" } : null;
  if (event.action !== "short" && event.action !== "long") return null;
  if (event.key === "start") return { kind: "swap" };
  if (event.key === "ok") return event.action === "long" ? { kind: "jump" } : { kind: "next" };
  return { kind: "back" };
}
