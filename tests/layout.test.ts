// Every front-display layout fits the 72x16 display with its 1 px margin (src/front.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Config } from "../src/config.ts";
import { front } from "../src/front.ts";
import type { Notation } from "../src/keys.ts";
import type { Page } from "../src/pages.ts";
import { LABEL_WIDTH, boldWidth, smallWidth } from "../src/widths.ts";

const NOTATIONS: Notation[] = ["alphanumeric", "musical", "numeric"];
const STILL = { spin: null, beat: false, atLimit: false };

interface Placed {
  readonly id: string;
  readonly left: number;
  readonly right: number;
  readonly top: boolean;
}

/** Where each text and sign of a frame lies across the display, and whether it is on the top line. */
function placed(frame: ReturnType<typeof front>): Placed[] {
  const out: Placed[] = [];
  for (const element of frame) {
    const x = element.x ?? 0;
    if (element.type === "text") {
      const width =
        element.font === "bold"
          ? boldWidth(element.text)
          : element.font === "tiny"
            ? LABEL_WIDTH[element.text as keyof typeof LABEL_WIDTH]
            : smallWidth(element.text);
      // The page's name hangs from the top line's baseline; everything else on the top line is placed by its top.
      const top = element.id === "page" || element.align !== "bottom_left";
      out.push({ id: element.id, left: x, right: x + width, top });
    } else if (element.type === "xpmbitmap" && element.id !== "wheel") {
      const width = Number(element.data.split("\n")[1].split(" ")[0]);
      out.push({ id: element.id, left: x, right: x + width, top: false });
    }
  }
  return out;
}

function everyFrame(each: (frame: ReturnType<typeof front>, what: string) => void): void {
  for (const notation of NOTATIONS) {
    for (const [boosts, diagonal] of [[true, true], [true, false], [false, true]] as const) {
      const config: Config = { notation, pitchRange: 16, boosts, diagonal, sounds: true, showTips: "once" };
      for (const page of ["mix", "boost", "bpm"] as Page[]) {
        for (let n = 1; n <= 12; n += 1) {
          for (const letter of ["A", "B"] as const) {
            for (const bpm of [40, 126, 207, 240]) {
              each(front(page, { key: { n, letter }, bpm }, config, STILL), `${notation} ${page} ${n}${letter} ${bpm}`);
            }
          }
        }
      }
    }
  }
}

test("nothing runs past the right margin", () => {
  everyFrame((frame, what) => {
    for (const item of placed(frame)) assert.ok(item.right <= 72, `${item.id} ends at ${item.right}: ${what}`);
  });
});

test("nothing on a line overlaps what stands before it", () => {
  everyFrame((frame, what) => {
    for (const top of [true, false]) {
      const line = placed(frame)
        .filter((item) => item.top === top)
        .sort((a, b) => a.left - b.left);
      for (let i = 1; i < line.length; i += 1) {
        assert.ok(line[i].left >= line[i - 1].right, `${line[i - 1].id} and ${line[i].id} overlap: ${what}`);
      }
    }
  });
});

test("with number-letter names, every MIX line shows the move signs", () => {
  const config: Config = { notation: "alphanumeric", pitchRange: 6, boosts: true, diagonal: true, sounds: true, showTips: "once" };
  for (let n = 1; n <= 12; n += 1) {
    for (const letter of ["A", "B"] as const) {
      const frame = front("mix", { key: { n, letter }, bpm: 126 }, config, STILL);
      assert.equal(frame.filter((element) => element.type === "xpmbitmap" && element.id.startsWith("s")).length, 3);
    }
  }
});
