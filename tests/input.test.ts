// What each control means on each page (src/input.ts and src/pages.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Config } from "../src/config.ts";
import { decode } from "../src/input.ts";
import { holdTarget, okTarget, pagesFor } from "../src/pages.ts";

const config = (boosts: boolean, diagonal: boolean): Config => ({ notation: "alphanumeric", pitchRange: 6, boosts, diagonal, sounds: true, showTips: "once" });

test("a button counts once, on its short or long press: its press, repeats and release do nothing; OK held is its own", () => {
  for (const action of ["press", "release", "repeat"]) {
    assert.equal(decode({ key: "start", action }, "mix"), null);
    assert.equal(decode({ key: "ok", action }, "mix"), null);
    assert.equal(decode({ key: "back", action }, "boost"), null);
  }
  // A press held past 0.3 s sends long and no short: it still counts.
  assert.deepEqual(decode({ key: "start", action: "long" }, "mix"), { kind: "swap" });
  assert.deepEqual(decode({ key: "ok", action: "long" }, "bpm"), { kind: "jump" });
  assert.deepEqual(decode({ key: "ok", action: "long" }, "mix"), { kind: "jump" });
  assert.deepEqual(decode({ key: "back", action: "long" }, "boost"), { kind: "back" });
  assert.equal(decode({ key: "start", action: "long" }, "bpm"), null);
  assert.deepEqual(decode({ key: "ok", action: "short" }, "mix"), { kind: "next" });
  assert.deepEqual(decode({ key: "ok", action: "short" }, "bpm"), { kind: "next" });
  assert.deepEqual(decode({ key: "back", action: "short" }, "bpm"), { kind: "back" });
});

test("Start swaps minor and major, except on the BPM page, where it taps the beat on the way down", () => {
  assert.deepEqual(decode({ key: "start", action: "short" }, "mix"), { kind: "swap" });
  assert.deepEqual(decode({ key: "start", action: "short" }, "boost"), { kind: "swap" });
  assert.deepEqual(decode({ key: "start", action: "press" }, "bpm"), { kind: "tap" });
  assert.equal(decode({ key: "start", action: "short" }, "bpm"), null);
  assert.equal(decode({ key: "start", action: "press" }, "mix"), null);
});

test("a wheel turn is one click either way", () => {
  assert.deepEqual(decode({ key: "encoder", action: "clockwise", delta: 1 }, "mix"), { kind: "turn", delta: 1 });
  assert.deepEqual(decode({ key: "encoder", action: "counterclockwise", delta: -1 }, "bpm"), { kind: "turn", delta: -1 });
});

test("OK goes between MIX and BOOST, to BPM when there is no BOOST, and from BPM back to MIX; Hold OK to BPM and back", () => {
  assert.deepEqual(pagesFor(config(true, false)), ["mix", "boost", "bpm"]);
  assert.deepEqual(pagesFor(config(false, true)), ["mix", "boost", "bpm"]);
  assert.deepEqual(pagesFor(config(false, false)), ["mix", "bpm"]);
  assert.equal(okTarget("mix", config(true, false)), "boost");
  assert.equal(okTarget("boost", config(true, false)), "mix");
  assert.equal(okTarget("bpm", config(true, true)), "mix");
  assert.equal(okTarget("mix", config(false, false)), "bpm");
  assert.equal(okTarget("bpm", config(false, false)), "mix");
  assert.equal(holdTarget("mix"), "bpm");
  assert.equal(holdTarget("boost"), "bpm");
  assert.equal(holdTarget("bpm"), "mix");
});
