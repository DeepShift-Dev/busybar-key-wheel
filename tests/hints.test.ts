// The hint cards (src/hints.ts), their pictures (src/buttons.ts) and the help lines (src/back.ts). Run: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { helpLines } from "../src/back.ts";
import { BUTTON_BLUE } from "../src/buttons.ts";
import { HINT_TEXT_X, LEAD_WIDTH, hintCard } from "../src/front.ts";
import { CARDS, TURN_GUARD_MS, createHints } from "../src/hints.ts";
import type { Hint } from "../src/store.ts";

/** A clock the test moves by hand, and a store kept in a set. */
function rig(always = false, seenBefore: Hint[] = []) {
  let t = 0;
  const seen = new Set<Hint>(seenBefore);
  let changes = 0;
  const hints = createHints(
    () => (changes += 1),
    () => always,
    () => t,
    (hint) => seen.has(hint),
    (hint) => seen.add(hint),
  );
  return { hints, seen, changes: () => changes, wait: (ms: number) => (t += ms) };
}

test("each control moves on one card and the last one ends them, marking them seen", () => {
  const { hints, seen } = rig();
  hints.start("hint");
  assert.deepEqual(hints.card, CARDS.hint[0]);
  for (let i = 1; i < CARDS.hint.length; i += 1) {
    hints.step(false);
    assert.deepEqual(hints.card, CARDS.hint[i]);
    assert.equal(seen.has("hint"), false);
  }
  hints.step(false);
  assert.equal(hints.card, null);
  assert.equal(seen.has("hint"), true);
});

test("a wheel turn moves on a card only once the card has shown for a moment", () => {
  const { hints, wait } = rig();
  hints.start("hint");
  hints.step(true);
  assert.deepEqual(hints.card, CARDS.hint[0]);
  wait(TURN_GUARD_MS);
  hints.step(true);
  hints.step(true);
  assert.deepEqual(hints.card, CARDS.hint[1]);
  hints.cancel();
});

test("Back puts the cards away and marks them seen; leaving partway does not", () => {
  const first = rig();
  first.hints.start("hint");
  first.hints.dismiss();
  assert.equal(first.hints.card, null);
  assert.equal(first.seen.has("hint"), true);

  const second = rig();
  second.hints.start("hint");
  second.hints.step(false);
  second.hints.cancel();
  assert.equal(second.hints.card, null);
  assert.equal(second.seen.has("hint"), false);
});

test("seen tips stay away on Once, show again on Always, and never twice in one run", () => {
  const once = rig(false, ["hint"]);
  once.hints.start("hint");
  assert.equal(once.hints.card, null);

  const always = rig(true, ["hint", "hint_bpm"]);
  always.hints.start("hint_bpm");
  assert.deepEqual(always.hints.card, CARDS.hint_bpm[0]);
  always.hints.dismiss();
  always.hints.start("hint_bpm");
  assert.equal(always.hints.card, null);
});

/** Advance of each printable letter in the small font, from busy-lib's font map (the reader is Routine's). */
function smallWidths(): Map<string, number> {
  const path = new URL("../node_modules/@busy-app/busy-lib/dist/Utils/font/maps/small.json", import.meta.url);
  const raw = JSON.parse(readFileSync(path, "utf8")).fonts.small as { runs: number[]; firstCode: number; fallback: number[] };
  const table = new Map<string, number>();
  let prev = raw.firstCode;
  const ranges: [number, number, number][] = [];
  for (let i = 0; i < raw.runs.length; i += 5) {
    const first = prev + raw.runs[i];
    const last = first + raw.runs[i + 1];
    ranges.push([first, last, raw.runs[i + 2]]);
    prev = last;
  }
  for (let code = 32; code < 127; code += 1) {
    const hit = ranges.find(([a, b]) => a <= code && code <= b);
    table.set(String.fromCharCode(code), hit ? hit[2] : raw.fallback[0]);
  }
  return table;
}

test("every help line, in small capitals, fits the back display left of the status bar, in the shared format", () => {
  const SMALL = smallWidths();
  const all = (["mix", "boost", "bpm"] as const).flatMap((page) => [true, false].map((boost) => [`${page}${boost ? "" : " (no BOOST)"}`, helpLines(page, boost)] as const));
  for (const [page, lines] of all) {
    for (const line of lines) {
      const width = [...line].reduce((sum, letter) => sum + (SMALL.get(letter) ?? 0), 0) - 1;
      assert.ok(width <= 140, `${page}: "${line}" is ${width} px`);
    }
    assert.match(lines[0], /^START: [A-Z]+ {3}OK: [A-Z]+ {3}TURN: [A-Z]+$/);
    assert.match(lines[1], /^(HOLD OK: [A-Z]+ {3})?BACK: [A-Z]+$/);
  }
});

test("every tip card has a button picture and two lines of at most 56 px beside it", () => {
  const SMALL = smallWidths();
  const width = (text: string): number => [...text].reduce((sum, letter) => sum + (SMALL.get(letter) ?? 0), 0) - 1;
  for (const [hint, cards] of Object.entries(CARDS)) {
    for (const card of cards) {
      const front = hintCard(card);
      const control = card.lead + card.name;
      assert.equal(front[0]?.type, "xpmbitmap", `${hint}: "${control}" has a picture`);
      for (const line of [control, card.effect, card.effectNoBoost ?? ""]) {
        assert.ok(width(line) <= 56, `${hint}: "${line}" is ${width(line)} px`);
      }
    }
  }
});

test("on every tip card the control's name is in button blue, right after the words before it, the rest not", () => {
  const SMALL = smallWidths();
  const advance = (text: string): number => [...text].reduce((sum, letter) => sum + (SMALL.get(letter) ?? 0), 0);
  for (const lead of Object.keys(LEAD_WIDTH) as (keyof typeof LEAD_WIDTH)[]) {
    assert.equal(LEAD_WIDTH[lead], advance(lead), `"${lead}" reaches ${advance(lead)} px`);
  }
  assert.match(BUTTON_BLUE, /^#66CCFF/i);
  for (const cards of Object.values(CARDS)) {
    for (const card of cards) {
      const words = hintCard(card).filter((e) => e.type === "text");
      const name = words.find((e) => e.type === "text" && e.text === card.name);
      assert.ok(name !== undefined && name.type === "text" && name.color === BUTTON_BLUE, `"${card.name}" is blue`);
      assert.equal(name.x, HINT_TEXT_X + LEAD_WIDTH[card.lead]);
      assert.match(card.name, /^(Hold )?(Start|OK|Back|Turn)$/);
      for (const other of words) if (other !== name && other.type === "text") assert.notEqual(other.color, BUTTON_BLUE);
    }
  }
});
