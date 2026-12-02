// The hint cards: one control each and what it does, shown at the first launch and at the first visit to the BPM
// page (or at every launch, with the Show tips setting on Always). They follow each other by themselves. A control
// used while a card shows moves on to the next card and does nothing else, so no card is skipped and nothing changes
// by accident; Back puts them away and stays in the app. They count as seen once the last card has shown or Back put
// them away: an app closed partway through shows them again next time.
import type { Button } from "./buttons.ts";
import { hintSeen, markHintSeen, type Hint } from "./store.ts";
import { createTimer } from "./timer.ts";

/**
 * A hint card: the button it is about (its picture); the control, as a word or two before it ("Press ") and its name
 * as the device labels it, drawn in button blue; and what it does, with another wording for when there is no BOOST page.
 */
export interface Card {
  readonly button: Button;
  readonly lead: "" | "Press ";
  readonly name: string;
  readonly effect: string;
  readonly effectNoBoost?: string;
}

export const CARDS: Record<Hint, readonly Card[]> = {
  hint: [
    { button: "turn", lead: "", name: "Turn", effect: "sets the key" },
    { button: "start", lead: "Press ", name: "Start", effect: "minor or major" },
    { button: "ok", lead: "Press ", name: "OK", effect: "MIX or BOOST", effectNoBoost: "MIX or BPM" },
    { button: "hold", lead: "", name: "Hold OK", effect: "BPM page" },
    { button: "back", lead: "Press ", name: "Back", effect: "MIX, then leave" },
  ],
  hint_bpm: [
    { button: "start", lead: "Press ", name: "Start", effect: "on every beat" },
    { button: "turn", lead: "", name: "Turn", effect: "sets the tempo" },
    { button: "ok", lead: "Press ", name: "OK", effect: "back to MIX" },
  ],
};

/** How long each card stays, unless a control moves it on sooner. */
export const CARD_MS = 2600;

/**
 * A wheel turn this soon after a card came up does not move it on: one turn of the wheel sends several clicks, and
 * the rest of a turn that moved on one card must not skip the next.
 */
export const TURN_GUARD_MS = 600;

export interface Hints {
  /** Starts a hint, unless it showed already in this run, or was seen before and tips show only once. */
  start(hint: Hint): void;
  /** A control used while a card shows: the next card, or the end after the last. A turn too soon counts for nothing. */
  step(turn: boolean): void;
  /** Back: puts the cards away and remembers them as seen. */
  dismiss(): void;
  /** Leaving the app: stops the cards without counting them as seen. */
  cancel(): void;
  /** The card showing, or null. */
  readonly card: Card | null;
}

/**
 * `changed` is called whenever the card showing changes; `always` says whether the Show tips setting is on Always.
 * `seen` and `markSeen` are the store's, replaceable in tests.
 */
export function createHints(
  changed: () => void,
  always: () => boolean,
  now: () => number = Date.now,
  seen: (hint: Hint) => boolean = hintSeen,
  markSeen: (hint: Hint) => void = markHintSeen,
): Hints {
  const timer = createTimer();
  const shown = new Set<Hint>();
  let showing: Hint | null = null;
  let index = 0;
  let shownAt = 0;

  const finish = (): void => {
    if (showing === null) return;
    markSeen(showing);
    showing = null;
    timer.cancel();
  };

  const advance = (): void => {
    if (showing !== null && index + 1 < CARDS[showing].length) {
      index += 1;
      shownAt = now();
      timer.start(CARD_MS, advance);
    } else {
      finish();
    }
    changed();
  };

  return {
    start(hint) {
      if (showing !== null || shown.has(hint)) return;
      if (!always() && seen(hint)) return;
      shown.add(hint);
      showing = hint;
      index = 0;
      shownAt = now();
      timer.start(CARD_MS, advance);
      changed();
    },
    step(turn) {
      if (showing === null) return;
      if (turn && now() - shownAt < TURN_GUARD_MS) return;
      timer.cancel();
      advance();
    },
    dismiss() {
      if (showing === null) return;
      finish();
      changed();
    },
    cancel() {
      showing = null;
      timer.cancel();
    },
    get card() {
      return showing === null ? null : CARDS[showing][index];
    },
  };
}
