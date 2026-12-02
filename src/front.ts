// The front display, 72x16 in colour: two lines, readable at a glance.
//
//   (wheel) 8A Am      MIX     the playing key, its second name, the page's name
//   (wheel) v7A ^9A =8B        the keys that mix with it, each behind the sign of its move
//
//   BOOST is laid out the same, with the bolder moves: the energy lifts and the diagonal.
//
//   (beat)  126        BPM     the playing tempo, beside a dot that beats in time
//   (beat)  RANGE 119-134      the tempos the pitch fader can reach
//
// Texts are placed by hand, with their widths from a small table (widths.ts).
import { BUTTON_BLUE, buttonPicture } from "./buttons.ts";
import type { Config } from "./config.ts";
import { rule, text } from "./elements.ts";
import type { Card } from "./hints.ts";
import { boostMoves, keyName, mixMoves, otherName, type Move } from "./keys.ts";
import type { Page } from "./pages.ts";
import { DIM, SIGN_ON, SOFT, WHITE, keyColor } from "./palette.ts";
import type { Element } from "./screen.ts";
import { sign, signWidth } from "./signs.ts";
import type { Track } from "./store.ts";
import { reach } from "./tempo.ts";
import { frontWheel } from "./wheel.ts";
import { LABEL_WIDTH, boldWidth, smallWidth } from "./widths.ts";

/** The sections of spin.anim (drawn by tools/make_art.py), played over the wheel when the key changes. */
export type Spin = "cw" | "ccw" | "swap";

/**
 * A section to play. Drawing the same element again does nothing, so every section has a twin of the same frames
 * ("cw2"): playing the twin next time makes the same move twice play twice.
 */
export interface SpinPlay {
  readonly section: Spin;
  readonly twin: boolean;
}

/** What moves besides the texts. */
export interface Motion {
  readonly spin: SpinPlay | null;
  /** Whether the BPM page's dot is on a beat. */
  readonly beat: boolean;
  /** Whether a turn just reached the end of the tempo range: the tempo dims for a moment to say so. */
  readonly atLimit: boolean;
}

const WIDTH = 72;
/** The last column a text may use: a 1 px margin on the right. */
const RIGHT = WIDTH - 1;
/** Where the texts start: right of the 16 px wheel, after a 2 px gap. */
const TEXT_X = 18;
/** The bold top line sits 2 px above the display so its capitals fill the upper half. */
const TOP_Y = -2;
const SMALL_TOP_Y = -1;
const LABEL_BASELINE = 8;
const BOTTOM_LABEL_BASELINE = 16;
const BOTTOM_BASELINE = 17;
/** The top row of a move's sign, level with the capitals of the bottom line. */
const SIGN_Y = 10;
/** Space kept clear between the second key name and the page's name. */
const NAME_CLEARANCE = 3;
/** The widest and narrowest gap between the keys of the bottom line. */
const MAX_GAP = 7;
const MIN_GAP = 2;

const PAGE_WORD = { mix: "MIX", boost: "BOOST", bpm: "BPM" } as const;

const SPIN_PATH = "animations/spin.anim";

/** Where the page's name starts: small in the top right corner. */
function pageWordX(page: Page): number {
  return RIGHT - LABEL_WIDTH[PAGE_WORD[page]];
}

function pageWord(page: Page): Element {
  return text("page", PAGE_WORD[page], "tiny", DIM, pageWordX(page), LABEL_BASELINE, "bottom_left");
}

/** The top line of a key page: the playing key in its colour, and its second name where the page's name leaves room. */
function keyLine(page: Page, track: Track, config: Config): Element[] {
  const name = keyName(track.key, config.notation);
  const other = otherName(track.key, config.notation);
  const line = [text("big", name, "bold", keyColor(track.key), TEXT_X, TOP_Y)];
  const x = TEXT_X + boldWidth(name) + 3;
  if (x + smallWidth(other) <= pageWordX(page) - NAME_CLEARANCE) line.push(text("aka", other, "small", DIM, x, SMALL_TOP_Y));
  return line;
}

/**
 * The bottom line of a key page: each move's key in its colour behind the sign of its move, spread over the line.
 * Where the names are too wide for the signs too (a few long musical names), the signs are left out and the gaps
 * narrowed: the names matter more.
 */
function movesLine(list: readonly Move[], config: Config): Element[] {
  const names = list.map((move) => keyName(move.key, config.notation));
  const widths = names.map(smallWidth);
  const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);
  const room = RIGHT + 1 - TEXT_X;
  const gaps = Math.max(1, list.length - 1);
  // Each sign stands 1 px before its key. The full arrows where they fit, else the narrower ones.
  const fits = (compact: boolean): boolean =>
    sum(widths) + sum(list.map((move) => signWidth(move.id, compact) + 1)) + MIN_GAP * gaps <= room;
  const compact = !fits(false);
  const signed = fits(compact);
  const signs = list.map((move) => signWidth(move.id, compact) + 1);
  const used = sum(widths) + (signed ? sum(signs) : 0);
  const gap = Math.max(1, Math.min(MAX_GAP, Math.floor((room - used) / gaps)));

  const line: Element[] = [];
  let x = TEXT_X;
  list.forEach((move, i) => {
    if (signed) {
      line.push(sign(`s${i}`, move.id, x, SIGN_Y, SIGN_ON, "front", compact));
      x += signs[i];
    }
    line.push(text(`v${i}`, names[i], "small", keyColor(move.key), x, BOTTOM_BASELINE, "bottom_left"));
    x += widths[i] + gap;
  });
  return line;
}

/** The keys a key page's bottom line holds. */
export function movesOf(page: Page, track: Track, config: Config): Move[] {
  return page === "boost" ? boostMoves(track.key, config) : mixMoves(track.key);
}

/** The BPM page's dot, centred where the wheel is: big and in the key's colour on the beat, small and dim between. */
function beatDot(track: Track, on: boolean): Element {
  const size = on ? 10 : 4;
  const centre = 8;
  return {
    id: "beat",
    type: "rectangle",
    x: centre - size / 2,
    y: centre - size / 2,
    width: size,
    height: size,
    radius: size / 2,
    fill: "solid",
    fill_colors: [on ? keyColor(track.key) : DIM],
    border_width: 0,
    align: "top_left",
  };
}

function tempoPage(track: Track, config: Config, motion: Motion): Element[] {
  const { lo, hi } = reach(track.bpm, config.pitchRange);
  const rangeX = TEXT_X + LABEL_WIDTH.RANGE + 3;
  return [
    beatDot(track, motion.beat),
    pageWord("bpm"),
    text("big", String(track.bpm), "bold", motion.atLimit ? DIM : WHITE, TEXT_X, TOP_Y),
    text("range_label", "RANGE", "tiny", DIM, TEXT_X, BOTTOM_LABEL_BASELINE, "bottom_left"),
    text("range", `${lo}-${hi}`, "small", keyColor(track.key), rangeX, BOTTOM_BASELINE, "bottom_left"),
  ];
}

function keyPage(page: Page, track: Track, config: Config, motion: Motion): Element[] {
  const list = movesOf(page, track, config);
  const frame: Element[] = [
    frontWheel(
      track.key,
      list.map((move) => move.key),
    ),
    pageWord(page),
    ...keyLine(page, track, config),
    ...movesLine(list, config),
  ];
  if (motion.spin !== null) {
    const { section, twin } = motion.spin;
    frame.push({
      id: "spin",
      type: "animation",
      path: SPIN_PATH,
      section: twin ? `${section}2` : section,
      loop: false,
      x: 0,
      y: 0,
      z_index: 1,
      align: "top_left",
    });
  }
  return frame;
}

/** The front display of a page. */
export function front(page: Page, track: Track, config: Config, motion: Motion): Element[] {
  return page === "bpm" ? tempoPage(track, config, motion) : keyPage(page, track, config, motion);
}

/**
 * The display while the settings are on their way (at most 1.5 s): dark, one black pixel, since an empty display shows
 * the bar's bright Loading screen. Then the first tip card or the wheel comes in one step.
 */
export function dark(): Element[] {
  return [rule("dark", 0, 0, 1, "#000000FF", "front")];
}

/** Where a hint card's words start: right of the 12x16 corner that holds the button's picture. */
export const HINT_TEXT_X = 15;

/** How far the words before a control's name reach in the small font (its advances, the space included). */
export const LEAD_WIDTH: Record<Card["lead"], number> = { "": 0, "Press ": 22 };

/**
 * A hint card in place of the page: the button's picture on the left; the control on the top line, its name in button
 * blue after the words before it in white; what it does below, in the soft grey. `boost`: whether there is a BOOST page.
 */
export function hintCard(card: Card, boost = true): Element[] {
  const frame: Element[] = [buttonPicture(card.button)];
  if (card.lead !== "") frame.push(text("h0", card.lead, "small", WHITE, HINT_TEXT_X, SMALL_TOP_Y));
  frame.push(text("h0n", card.name, "small", BUTTON_BLUE, HINT_TEXT_X + LEAD_WIDTH[card.lead], SMALL_TOP_Y));
  const effect = !boost && card.effectNoBoost !== undefined ? card.effectNoBoost : card.effect;
  frame.push(text("h1", effect, "small", SOFT, HINT_TEXT_X, BOTTOM_BASELINE, "bottom_left"));
  return frame;
}
