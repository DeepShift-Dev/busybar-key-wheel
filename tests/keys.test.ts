// The mixing wheel's rules (src/keys.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { boostMoves, keyName, mixMoves, otherName, step, swap, type Key } from "../src/keys.ts";

const key = (n: number, letter: "A" | "B"): Key => ({ n, letter });
const names = (keys: readonly { key: Key }[]): string[] => keys.map((move) => keyName(move.key, "alphanumeric"));

test("stepping wraps round the twelve positions both ways", () => {
  assert.deepEqual(step(key(12, "A"), 1), key(1, "A"));
  assert.deepEqual(step(key(1, "B"), -1), key(12, "B"));
  assert.deepEqual(step(key(5, "A"), 24), key(5, "A"));
  assert.deepEqual(step(key(5, "A"), -13), key(4, "A"));
});

test("swapping minor and major twice gives the key back", () => {
  for (let n = 1; n <= 12; n += 1) {
    assert.deepEqual(swap(key(n, "A")), key(n, "B"));
    assert.deepEqual(swap(swap(key(n, "A"))), key(n, "A"));
  }
});

test("the safe moves are one step down, one step up and the minor/major swap", () => {
  assert.deepEqual(names(mixMoves(key(8, "A"))), ["7A", "9A", "8B"]);
  assert.deepEqual(names(mixMoves(key(1, "B"))), ["12B", "2B", "1A"]);
});

test("the bolder moves are two steps up, a semitone up (seven steps), and the diagonal, each when switched on", () => {
  assert.deepEqual(names(boostMoves(key(8, "A"), { boosts: true, diagonal: true })), ["10A", "3A", "9B"]);
  // From a major key the diagonal goes one step down to the minor ring.
  assert.deepEqual(names(boostMoves(key(8, "B"), { boosts: false, diagonal: true })), ["7A"]);
  assert.deepEqual(names(boostMoves(key(8, "A"), { boosts: true, diagonal: false })), ["10A", "3A"]);
  assert.deepEqual(boostMoves(key(8, "A"), { boosts: false, diagonal: false }), []);
});

test("every key has a name in each notation, and the musical names follow the circle of fifths", () => {
  assert.equal(keyName(key(8, "A"), "musical"), "Am");
  assert.equal(keyName(key(8, "B"), "musical"), "C");
  assert.equal(keyName(key(9, "B"), "musical"), "G");
  assert.equal(keyName(key(1, "A"), "musical"), "Abm");
  assert.equal(keyName(key(8, "A"), "numeric"), "1m");
  assert.equal(keyName(key(7, "B"), "numeric"), "12d");
  assert.equal(keyName(key(12, "A"), "alphanumeric"), "12A");
  const musical = new Set<string>();
  for (let n = 1; n <= 12; n += 1) {
    for (const letter of ["A", "B"] as const) {
      const name = keyName(key(n, letter), "musical");
      assert.ok(name.length >= 1 && name.length <= 3, name);
      musical.add(name);
    }
  }
  assert.equal(musical.size, 24);
});

test("the second name is the musical one, or the wheel position when the main name is musical", () => {
  assert.equal(otherName(key(8, "A"), "alphanumeric"), "Am");
  assert.equal(otherName(key(8, "A"), "numeric"), "Am");
  assert.equal(otherName(key(8, "A"), "musical"), "8A");
});
