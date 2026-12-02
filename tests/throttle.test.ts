// When a change is written to flash (src/throttle.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { writeDelay } from "../src/throttle.ts";

test("a change is written at once, then at most once per gap", () => {
  assert.equal(writeDelay(10_000, null, 2000), 0);
  assert.equal(writeDelay(10_500, 10_000, 2000), 1500);
  assert.equal(writeDelay(12_000, 10_000, 2000), 0);
  assert.equal(writeDelay(15_000, 10_000, 2000), 0);
});
