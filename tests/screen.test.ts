// The screen helper (src/screen.ts) against a stand-in for the bar. Firmware 1.5.1 refuses every clear (409) while a
// BUSY or custom timer runs: the app must go on drawing and tidy up once the bar lets it. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { OFF_X, createScreen, type DisplayClient, type Element } from "../src/screen.ts";

const TIMING = { retryFirstMs: 5, retryMaxMs: 20, clearAgainMs: 30 };
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const text = (id: string, words: string): Element => ({ id, type: "text", text: words, x: 1, y: 1, font: "small", color: "#FFFFFFFF" });

/** A bar that keeps its elements by id and, while `timerRuns`, answers 409 to every clear. */
function fakeBar() {
  const elements = new Map<string, Element>();
  const calls: string[] = [];
  const bar = {
    timerRuns: false,
    elements,
    calls,
    client: {
      async DisplayDraw(params) {
        calls.push(`draw ${(params.elements ?? []).map((e) => e.id).join(",")}`);
        for (const e of params.elements ?? []) elements.set(e.id, e);
      },
      async DisplayClear(params) {
        calls.push(`clear ${params.element_ids?.join(",") ?? "all"}`);
        if (bar.timerRuns) throw new Error("HTTP 409");
        if (params.element_ids === undefined) elements.clear();
        else for (const id of params.element_ids) elements.delete(id);
      },
    } satisfies DisplayClient,
  };
  return bar;
}

test("a refused clear does not stop the drawing, and the leftovers go once the bar allows it", async () => {
  const bar = fakeBar();
  const errors: unknown[] = [];
  const screen = createScreen("app", bar.client, (err) => errors.push(err), TIMING);

  screen.show([text("hint", "Turn wheel"), text("back", "help")]);
  await wait(5);
  assert.deepEqual([...bar.elements.keys()].sort(), ["back", "hint"]);

  // A timer starts: the next frame drops the hint, whose clear is refused.
  bar.timerRuns = true;
  screen.show([text("key", "8A"), text("back", "help")]);
  await wait(5);
  assert.ok(bar.elements.has("key"), "the new frame is drawn");
  assert.equal(errors.length, 1, "the refusal is said once");

  // Still refused: frames keep coming through, and the refusal is not said again.
  screen.show([text("key", "9A"), text("back", "help")]);
  await wait(5);
  assert.equal(bar.elements.get("key")?.type === "text" && bar.elements.get("key")?.text, "9A");
  await wait(40);
  assert.equal(errors.length, 1);
  assert.ok(bar.elements.has("hint"), "the leftover stays while the bar refuses");

  // The timer ends: with no new frame, the next try clears everything and draws the newest frame whole.
  bar.timerRuns = false;
  await wait(50);
  assert.deepEqual([...bar.elements.keys()].sort(), ["back", "key"]);
  assert.equal(bar.elements.get("key")?.type === "text" && bar.elements.get("key")?.text, "9A");
  screen.close();
});

test("after a reset (a short Back) the next frame is sent whole in one request, with no clear first", async () => {
  const bar = fakeBar();
  const screen = createScreen("app", bar.client, () => {}, TIMING);
  screen.show([text("h0", "Press Back"), text("back", "help")]);
  await wait(5);
  bar.calls.length = 0;
  screen.reset();
  screen.show([text("key", "8A"), text("back", "help")]);
  await wait(5);
  assert.deepEqual(bar.calls, ["draw key,back,h0", "clear h0"], "everything drawn, the old moved off, then cleared");
  assert.deepEqual([...bar.elements.keys()].sort(), ["back", "key"]);
  screen.close();
});

test("a draw refused again and again (firmware 1.5.1 while a timer runs) is said once, and the newest frame lands", async () => {
  const bar = fakeBar();
  const errors: unknown[] = [];
  const screen = createScreen("app", bar.client, (err) => errors.push(err), TIMING);
  const draw = bar.client.DisplayDraw.bind(bar.client);
  let refuse = true;
  bar.client.DisplayDraw = async (params) => {
    if (refuse) throw new Error("HTTP 409");
    await draw(params);
  };
  screen.show([text("key", "8A")]);
  await wait(60);
  screen.show([text("key", "9A")]);
  await wait(30);
  assert.equal(errors.length, 1, "the refusal is said once, not on every try");
  refuse = false;
  await wait(40);
  assert.equal(bar.elements.get("key")?.type === "text" && bar.elements.get("key")?.text, "9A");
  screen.close();
});

test("after a reset with clears refused, the whole frame is still drawn", async () => {
  const bar = fakeBar();
  const screen = createScreen("app", bar.client, () => {}, TIMING);
  screen.show([text("key", "8A")]);
  await wait(5);
  // Firmware 1.3.1 empties the display on a short Back; here the bar also refuses to clear.
  bar.elements.clear();
  bar.timerRuns = true;
  screen.reset();
  screen.show([text("key", "8A"), text("page", "MIX")]);
  await wait(5);
  assert.deepEqual([...bar.elements.keys()].sort(), ["key", "page"]);
  screen.close();
});

test("with nothing refused, only changed elements are sent and gone ones cleared by id", async () => {
  const bar = fakeBar();
  const screen = createScreen("app", bar.client, () => {}, TIMING);
  screen.show([text("a", "1"), text("b", "2")]);
  await wait(5);
  screen.show([text("a", "1"), text("c", "3")]);
  await wait(5);
  assert.deepEqual(bar.calls, ["draw a,b", "draw c,b", "clear b"], "b rides along off the display, then is cleared");
  screen.close();
});

test("a new frame swaps in one request: the gone elements ride along off the display, then are cleared", async () => {
  const bar = fakeBar();
  const screen = createScreen("app", bar.client, () => {}, TIMING);
  screen.show([text("h0", "Press OK"), text("h1", "next page"), text("back", "help")]);
  await wait(5);
  bar.calls.length = 0;
  const seen: Element[][] = [];
  const draw = bar.client.DisplayDraw.bind(bar.client);
  bar.client.DisplayDraw = async (params) => {
    seen.push([...(params.elements ?? [])]);
    await draw(params);
  };
  screen.show([text("key", "8A"), text("back", "help")]);
  await wait(5);
  assert.deepEqual(bar.calls, ["draw key,h0,h1", "clear h0,h1"], "one draw, the clear after it, none before");
  const moved = seen[0].filter((e) => e.id !== "key");
  assert.deepEqual(moved.map((e) => [e.id, e.x, e.type]), [["h0", OFF_X, "text"], ["h1", OFF_X, "text"]]);
  assert.deepEqual([...bar.elements.keys()].sort(), ["back", "key"]);
  screen.close();
});
