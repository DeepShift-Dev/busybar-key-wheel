// Key Wheel: what can I mix next? Set the playing track's key and tempo; the BUSY Bar shows the keys that mix with it
// and the tempos the pitch fader can reach.
//
//   MIX     wheel: move round the wheel   Start: minor/major    OK: BOOST (BPM with no BOOST)   Hold OK: BPM   Back: leave
//   BOOST   wheel: move round the wheel   Start: minor/major    OK: MIX                         Hold OK: BPM   Back: MIX
//   BPM     wheel: tempo up or down       Start: tap the beat   OK: MIX                         Hold OK: MIX   Back: MIX
//
// This file only wires the parts together: the state of the app, what each control does to it, and when to draw.
import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import { back } from "./back.ts";
import { createBeat } from "./beat.ts";
import { DEFAULTS, watchConfig, type Config } from "./config.ts";
import { dark, front, hintCard, type Spin, type SpinPlay } from "./front.ts";
import { createHints } from "./hints.ts";
import { decode, type Intent } from "./input.ts";
import { step, swap } from "./keys.ts";
import { holdTarget, okTarget, pagesFor, type Page } from "./pages.ts";
import { createScreen, type Element } from "./screen.ts";
import { createEdge } from "./sound.ts";
import { loadTrack, saveTrack } from "./store.ts";
import { createTapper, createTurnSpeed, tempoAfterClick } from "./tempo.ts";
import { writeDelay } from "./throttle.ts";
import { createTimer } from "./timer.ts";

const APP = manifest.id;

/** A change is written at once, then at most this often while changes go on: every write rewrites the bar's flash. */
const SAVE_GAP_MS = 2000;

/** The back display follows the front one once the hands are still: its wheel is the bigger picture to send. */
const BACK_AFTER_MS = 200;

/** How long the tempo stays dimmed when a turn meets the end of its range. */
const LIMIT_MS = 250;


function main(): void {
  const report = (err: unknown): void =>
    console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);

  const screen = createScreen(APP, device, report);
  const track = loadTrack();
  const tapper = createTapper();
  const turnSpeed = createTurnSpeed();
  const saveTimer = createTimer();
  const backTimer = createTimer();
  const limitTimer = createTimer();

  let config: Config = DEFAULTS;
  /**
   * False until the settings are known (at most 1.5 s): until then a hint card or a dark display is drawn, so no key
   * name shows in the wrong notation, and tips that Show tips: Always starts do not follow a first look at the wheel.
   */
  let ready = false;
  let page: Page = "mix";
  let saved = JSON.stringify(track);
  let lastSave: number | null = null;
  /** Whether a control was used yet: tips that Always shows start only on an untouched app. */
  let used = false;
  /** Whether the Show tips setting was read from the bar yet. */
  let tipsChecked = false;
  let spin: SpinPlay | null = null;
  let twin = false;
  let atLimit = false;
  let backFrame: Element[] = [];
  let stopped = false;

  const draw = (): void => {
    if (stopped) return;
    const card = hints.card;
    if (card !== null) screen.show([...hintCard(card, pagesFor(config).includes("boost")), ...backFrame]);
    else if (ready) screen.show([...front(page, track, config, { spin, beat: beat.lit, atLimit }), ...backFrame]);
    else screen.show(dark());
  };

  /** Works out the back display now and draws both. */
  const drawBoth = (): void => {
    backTimer.cancel();
    if (ready) backFrame = back(page, track, config);
    draw();
  };

  const hints = createHints(draw, () => config.showTips === "always");
  const edge = createEdge(APP, () => config.sounds, report);
  const beat = createBeat(() => track.bpm, draw);

  const save = (): void => {
    const text = JSON.stringify(track);
    if (text === saved) return;
    saved = text;
    lastSave = Date.now();
    saveTrack(track);
  };

  /** The first change is written at once, the rest at most every SAVE_GAP_MS (rules in throttle.ts). */
  const saveSoon = (): void => {
    if (saveTimer.pending) return;
    const wait = writeDelay(Date.now(), lastSave, SAVE_GAP_MS);
    if (wait === 0) save();
    else saveTimer.start(wait, save);
  };

  /** The track changed: show it now, follow on the back display, and save. */
  const changed = (): void => {
    draw();
    backTimer.start(BACK_AFTER_MS, drawBoth);
    saveSoon();
  };

  const play = (section: Spin): void => {
    twin = !twin;
    spin = { section, twin };
  };

  const show = (next: Page): void => {
    page = next;
    spin = null;
    tapper.reset();
    if (page === "bpm") {
      hints.start("hint_bpm");
      beat.start(Date.now());
    } else {
      beat.stop();
    }
    drawBoth();
  };

  /** A turn on the BPM page: one BPM a click, or steps of 5 when turned fast one way (rules in tempo.ts). */
  const turnTempo = (delta: number): void => {
    const bpm = tempoAfterClick(track.bpm, delta, turnSpeed.click(Date.now(), delta));
    tapper.reset();
    if (bpm === track.bpm) {
      // The end of the range: say so instead of ignoring the turn. The note plays once as the end is reached, not for
      // every click of a turn that keeps going.
      if (!atLimit) edge.play();
      atLimit = true;
      draw();
      limitTimer.start(LIMIT_MS, () => {
        atLimit = false;
        draw();
      });
      return;
    }
    track.bpm = bpm;
    changed();
  };

  const leave = (): void => {
    hints.cancel();
    beat.stop();
    backTimer.cancel();
    limitTimer.cancel();
    saveTimer.cancel();
    stopWatching();
    save();
    stopped = true;
    screen.close();
    // Not from inside the handler: with nothing else left, the unbind ends the app while this still runs.
    setTimeout(unbind, 0);
  };

  const act = (intent: Intent): void => {
    switch (intent.kind) {
      case "turn":
        if (page === "bpm") {
          turnTempo(intent.delta);
        } else {
          track.key = step(track.key, intent.delta);
          play(intent.delta > 0 ? "cw" : "ccw");
          changed();
        }
        break;
      case "swap":
        track.key = swap(track.key);
        play("swap");
        changed();
        break;
      case "tap": {
        const now = Date.now();
        const bpm = tapper.tap(now);
        // The dot answers every tap and beats on from it.
        beat.start(now);
        if (bpm !== null && bpm !== track.bpm) {
          track.bpm = bpm;
          changed();
        }
        break;
      }
      case "next":
        show(okTarget(page, config));
        break;
      case "jump":
        show(holdTarget(page));
        break;
      case "back":
        if (page === "mix") {
          leave();
        } else {
          // Firmware 1.3.1 clears the app's elements on a short Back: send the next frame whole.
          screen.reset();
          show("mix");
        }
        break;
    }
  };

  const unbind = listen("input", (event) => {
    if (stopped) return;
    const intent = decode(event, page);
    if (intent === null) return;
    used = true;
    if (hints.card !== null) {
      // While a card shows, a control only moves the cards on; Back puts them away and stays in the app.
      if (intent.kind === "back") {
        // Firmware 1.3.1 clears the app's elements on a short Back: send the next frame whole.
        screen.reset();
        hints.dismiss();
      } else {
        hints.step(intent.kind === "turn");
      }
      return;
    }
    act(intent);
  });

  const stopWatching = watchConfig((loaded, fromBar) => {
    config = loaded;
    ready = true;
    // A page the settings switched off is no page to stay on.
    if (!pagesFor(config).includes(page)) page = "mix";
    drawBoth();
    // Show tips on Always: the first settings from the bar start the tips, if nobody has pressed anything yet. Should
    // the bar not answer, the tips show only once.
    if (fromBar && !tipsChecked) {
      tipsChecked = true;
      if (!used) hints.start("hint");
    }
  }, report);

  hints.start("hint");
  draw();
}

main();
