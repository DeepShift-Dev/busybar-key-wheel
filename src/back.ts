// The back display, 160x80 in grays: what does not fit on the front. On the key pages, the big wheel and every move
// with what it does; on the BPM page, the tempo's other ranges and how to set it. Each ends with the controls.
import type { Config } from "./config.ts";
import { rule, text, type Align, type Font } from "./elements.ts";
import { movesOf } from "./front.ts";
import { boostMoves, keyName, mixMoves, otherName, type MoveId } from "./keys.ts";
import { pagesFor, type Page } from "./pages.ts";
import { DIM, FAINT, SIGN_OFF, SIGN_ON, SOFT, WHITE } from "./palette.ts";
import type { Element } from "./screen.ts";
import { sign } from "./signs.ts";
import type { Track } from "./store.ts";
import { SEMITONE_PERCENT, reach } from "./tempo.ts";
import { BACK_WHEEL, backWheel } from "./wheel.ts";

/** What each move does to the mix. */
const MOVE_LABEL: Record<MoveId, string> = {
  down: "Step down",
  up: "Step up",
  swap: "Mood swap",
  boost: "Energy boost",
  lift: "Semitone up",
  diagonal: "Diagonal",
};

/** The display's right 12 px are the BUSY Bar's own status bar. */
const RIGHT = 144;
const LEFT = 4;
const HEADER_Y = 1;
const HEADER_SMALL_Y = 3;
/** Where the second name starts in the header, after the widest bold name. */
const HEADER_SECOND_X = 34;
const RULE_Y = 11;
/**
 * The two help lines at the foot, by their top, in small capitals (BUSY's guidelines keep tiny off the back display):
 * they are 5 px tall and start 2 px below their top, so they take rows 68-72 and 74-78, under the wheel's numbers and
 * the last move, and a row clear of the edge below.
 */
const HELP_Y = [66, 72] as const;
/** The rows below the rule: one every 9 px (the small font's line height), from just under the rule. */
const ROW_Y = 13;
const ROW_HEIGHT = 9;
/** A little air between the safe moves and the bolder ones. */
const GROUP_GAP = 2;

/** The small font's capitals start this far below its top: a sign there stands level with them. */
const SIGN_DROP = 3;

/** The list of moves, right of the wheel: sign, key name, what the move does. */
const LIST_X = BACK_WHEEL.x + BACK_WHEEL.size + 6;
const LIST_NAME_X = LIST_X + 7;
const LIST_LABEL_X = LIST_X + 30;

function backText(id: string, value: string, font: Font, color: string, x: number, y: number, align: Align = "top_left"): Element {
  return text(id, value, font, color, x, y, align, "back");
}

function header(big: string, second: string, side: string): Element[] {
  return [
    backText("b_big", big, "bold", WHITE, LEFT, HEADER_Y),
    backText("b_aka", second, "small", DIM, HEADER_SECOND_X, HEADER_SMALL_Y),
    backText("b_side", side, "small", WHITE, RIGHT, HEADER_SMALL_Y, "top_right"),
    rule("b_rule", LEFT, RULE_Y, RIGHT - LEFT, FAINT, "back"),
  ];
}

/**
 * The controls of each page, in the format every app of this author shares: Start/Pause, OK and the wheel on the first
 * line, the hold and Back on the second. `boost`: whether there is a BOOST page (without one, OK on MIX goes to BPM).
 * Exported for the test that checks they fit.
 */
export function helpLines(page: Page, boost: boolean): readonly [string, string] {
  if (page === "bpm") return ["START: TAP   OK: MIX   TURN: BPM", "BACK: MIX"];
  if (page === "boost") return ["START: SWAP   OK: MIX   TURN: KEY", "HOLD OK: BPM   BACK: MIX"];
  return [`START: SWAP   OK: ${boost ? "BOOST" : "BPM"}   TURN: KEY`, "HOLD OK: BPM   BACK: LEAVE"];
}

function help(page: Page, config: Config): Element[] {
  return helpLines(page, pagesFor(config).includes("boost")).map((line, i) =>
    backText(`b_help${i}`, line, "small", SOFT, LEFT, HELP_Y[i]),
  );
}

/** The key pages: the wheel, then every move. Those of the page showing are bright, as on the wheel; the rest dim. */
function keyBack(page: Page, track: Track, config: Config): Element[] {
  const safe = mixMoves(track.key);
  const all = [...safe, ...boostMoves(track.key, config)];
  const frame: Element[] = [
    ...header(keyName(track.key, config.notation), otherName(track.key, config.notation), `${track.bpm} BPM`),
    backWheel(
      track.key,
      movesOf(page, track, config).map((move) => move.key),
    ),
  ];
  all.forEach((move, i) => {
    const bolder = i >= safe.length;
    const here = bolder === (page === "boost");
    const y = ROW_Y + i * ROW_HEIGHT + (bolder ? GROUP_GAP : 0);
    frame.push(sign(`b_s${i}`, move.id, LIST_X, y + SIGN_DROP, here ? SIGN_ON : SIGN_OFF, "back"));
    frame.push(backText(`b_m${i}`, keyName(move.key, config.notation), "small", here ? WHITE : DIM, LIST_NAME_X, y));
    frame.push(backText(`b_l${i}`, MOVE_LABEL[move.id], "small", here ? SOFT : DIM, LIST_LABEL_X, y));
  });
  frame.push(...help(page, config));
  return frame;
}

/** Half and double time are shown only where they land on a dance tempo: 87 doubles to 174, 240 does not to 480. */
const SHOWN_TEMPOS = { lo: 60, hi: 200 };

/** The half- and double-time ranges, those that make sense at this tempo. */
function otherTimes(bpm: number, percent: number): string {
  const parts: string[] = [];
  for (const [word, tempo] of [["Half", bpm / 2], ["Double", bpm * 2]] as const) {
    if (tempo < SHOWN_TEMPOS.lo || tempo > SHOWN_TEMPOS.hi) continue;
    const { lo, hi } = reach(tempo, percent);
    parts.push(`${word} ${lo}-${hi}`);
  }
  return parts.length > 0 ? parts.join("  ") : "No half or double time near";
}

/** The BPM page: the range the fader reaches, half and double time, when the key moves, and how to set the tempo. */
function tempoBack(track: Track, config: Config): Element[] {
  const range = reach(track.bpm, config.pitchRange);
  const row = (i: number): number => ROW_Y + i * ROW_HEIGHT;
  return [
    ...header(String(track.bpm), "BPM", keyName(track.key, config.notation)),
    backText("b_t0", `Pitch range ${config.pitchRange}%`, "small", DIM, LEFT, row(0)),
    backText("b_t1", `Mixes with ${range.lo}-${range.hi} BPM`, "small", WHITE, LEFT, row(1)),
    backText("b_t2", otherTimes(track.bpm, config.pitchRange), "small", SOFT, LEFT, row(2)),
    backText("b_t3", `${SEMITONE_PERCENT}% without key lock: a semitone`, "small", DIM, LEFT, row(3)),
    backText("b_t4", "Press Start on each beat", "small", DIM, LEFT, row(4)),
    backText("b_t5", "Turn fast for steps of 5", "small", DIM, LEFT, row(5)),
    ...help("bpm", config),
  ];
}

/** The back display of a page. */
export function back(page: Page, track: Track, config: Config): Element[] {
  return page === "bpm" ? tempoBack(track, config) : keyBack(page, track, config);
}
