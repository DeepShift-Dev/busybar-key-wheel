// Tempo arithmetic (src/tempo.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { clampBpm, createTapper, createTurnSpeed, reach, tempoAfterClick } from "../src/tempo.ts";

test("the reach is every whole tempo the pitch fader can bring to the playing one", () => {
  assert.deepEqual(reach(126, 6), { lo: 119, hi: 134 });
  // 125 x 1.16 is exactly 145: floating point would make the low end 126.
  assert.deepEqual(reach(145, 16), { lo: 125, hi: 172 });
  for (const percent of [6, 10, 16]) {
    for (let bpm = 40; bpm <= 240; bpm += 1) {
      const { lo, hi } = reach(bpm, percent);
      const reaches = (x: number): boolean => x * (100 + percent) >= bpm * 100 && x * (100 - percent) <= bpm * 100;
      assert.ok(reaches(lo) && !reaches(lo - 1), `low end at ${bpm} BPM, ${percent}%`);
      assert.ok(reaches(hi) && !reaches(hi + 1), `high end at ${bpm} BPM, ${percent}%`);
    }
  }
});

test("tempos are whole numbers from 40 to 240", () => {
  assert.equal(clampBpm(12), 40);
  assert.equal(clampBpm(300), 240);
  assert.equal(clampBpm(127.6), 128);
});

test("steady taps give their tempo, and a long pause starts a new count", () => {
  const tapper = createTapper();
  assert.equal(tapper.tap(0), null);
  assert.equal(tapper.tap(500), 120);
  assert.equal(tapper.tap(1000), 120);
  assert.equal(tapper.tap(1500), 120);
  assert.equal(tapper.tap(10000), null);
  assert.equal(tapper.tap(10469), 128);
});

test("four clicks one way within 400 ms make a fast turn; slower clicks or a change of direction do not", () => {
  const brisk = createTurnSpeed();
  assert.deepEqual([0, 100, 200, 300, 400].map((t) => brisk.click(t, 1)), [false, false, false, true, true]);
  const slow = createTurnSpeed();
  assert.deepEqual([0, 150, 300, 450, 600].map((t) => slow.click(t, 1)), [false, false, false, false, false]);
  const back = createTurnSpeed();
  assert.deepEqual([0, 50, 100, 150].map((t, i) => back.click(t, i === 3 ? -1 : 1)), [false, false, false, false]);
  // A pause lets the count lapse.
  assert.equal(brisk.click(2000, 1), false);
});

test("a fast click moves the tempo to the next multiple of 5 that way; a slow one moves it by 1", () => {
  assert.equal(tempoAfterClick(126, 1, false), 127);
  assert.equal(tempoAfterClick(126, -1, false), 125);
  assert.equal(tempoAfterClick(126, 1, true), 130);
  assert.equal(tempoAfterClick(126, -1, true), 125);
  assert.equal(tempoAfterClick(130, 1, true), 135);
  assert.equal(tempoAfterClick(130, -1, true), 125);
  assert.equal(tempoAfterClick(238, 1, true), 240);
  assert.equal(tempoAfterClick(41, -1, true), 40);
});

test("turned briskly, ten clicks from 126 BPM end at 160: three single steps, then steps of 5", () => {
  const speed = createTurnSpeed();
  let bpm = 126;
  for (let i = 0; i < 10; i += 1) bpm = tempoAfterClick(bpm, 1, speed.click(i * 80, 1));
  assert.equal(bpm, 160);
});
