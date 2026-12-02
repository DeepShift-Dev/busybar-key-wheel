// The limit note (src/sounds/edge.snd, from tools/make_sounds.py) and its Setup row. Run: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const RATE = 44100;

test("the limit note is a short raw sound, as long as src/sound.ts expects", () => {
  const bytes = readFileSync(new URL("../src/sounds/edge.snd", import.meta.url));
  assert.equal(bytes.length % 2, 0, "16-bit samples");
  assert.equal(Math.round(((bytes.length / 2) * 1000) / RATE), 90);
  const source = readFileSync(new URL("../src/sound.ts", import.meta.url), "utf8");
  assert.match(source, /EDGE_MS = 90;/);
});

test("the Sounds row is on by default and comes before Show tips", () => {
  const settings = JSON.parse(readFileSync(new URL("../src/appmeta/settings.json", import.meta.url), "utf8")) as {
    fields: Record<string, { type: string; label: string; default: unknown }>;
  };
  const ids = Object.keys(settings.fields);
  assert.deepEqual(ids.slice(-2), ["sounds", "show_tips"]);
  assert.equal(settings.fields.sounds?.type, "boolean");
  assert.equal(settings.fields.sounds?.label, "Sounds");
  assert.equal(settings.fields.sounds?.default, true);
});
