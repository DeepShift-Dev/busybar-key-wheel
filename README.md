# Key Wheel

**What can I mix next?** Key Wheel is a harmonic mixing helper for DJs on the [BUSY Bar](https://busy.app). Set the
key and tempo of the track that is playing, and the bar shows the keys that blend with it on a small clock-face
wheel, and the range of tempos your pitch fader can reach. It works offline and sends nothing anywhere.

<img src="screenshots/front-1@8x.png" width="576" alt="MIX page: the wheel with 8A in white and its three mixing keys lit; 8A Am on top; 7A, 9A and 8B below, each behind the sign of its move">
<img src="screenshots/front-2@8x.png" width="576" alt="BOOST page: the energy moves from 8A, 10A and 3A">
<img src="screenshots/front-3@8x.png" width="576" alt="BPM page: 126 BPM beside the beating dot, and the range 119-134">
<img src="screenshots/back-1@8x.png" width="480" alt="Back display on the MIX page: a numbered wheel and every suggested key with what the move does">
<img src="screenshots/back-2@8x.png" width="480" alt="Back display on the BPM page: the pitch range, the tempos it reaches, half and double time, and how to set the tempo">

## The moves

The wheel puts the twelve keys in fifths round a clock, each minor key (A, inner ring) beside its relative major
(B, outer ring). Neighbours share six of their seven notes, so a step round the wheel always sounds right.

| Sign | Move | From 8A | What it does |
| --- | --- | --- | --- |
| down arrow | Step down | 7A | One step anticlockwise: a smooth blend |
| up arrow | Step up | 9A | One step clockwise: a smooth blend with a little lift |
| two half-arrows | Mood swap | 8B | Same notes, minor to major (or back): the mood changes, the harmony holds |
| double chevron | Energy boost | 10A | Two steps up: a clear rise in energy |
| sharp | Semitone up | 3A | Seven steps, one semitone higher: the classic key change |
| diagonal arrow | Diagonal | 9B | One step and a swap at once (off by default) |

Every key has its own colour, and neighbours on the wheel have neighbouring hues, so a good match also looks like
one. Colour is never the only signal: every key is named, and its move shown by a sign (on all but a few layouts with long musical names, where the names take the room).

## How to use

| Control | On MIX and BOOST | On BPM |
| --- | --- | --- |
| Turn the wheel | Changes the playing key | Changes the tempo; turn fast for steps of 5 |
| Start/Pause | Swaps minor and major | Press on each beat to set the tempo |
| OK | Switches between MIX and BOOST (to BPM when there is no BOOST page) | Back to MIX |
| Hold OK | Goes to the BPM page | Back to MIX |
| Back | Leaves the app (from BOOST: back to MIX) | Back to MIX |

Start/Pause does each page's own action; OK switches between MIX and BOOST, the pages used most, and Hold OK jumps to
BPM. A press of Start/Pause or Back held a moment too long counts like a short one.

The first launch shows five short cards, one control each with a picture of its button and its name in blue, and the
BPM page shows three of its own on the first visit.
While a card shows, a control only moves on to the next card, and Back puts the cards away without leaving. Cards
cut short by closing the app show again next time. The two help lines at the foot of the back display name every
control of the page, Back included.

## Settings

Set in the app's Setup on the bar, or in the BUSY Bar's web page; a change shows within a few seconds, no restart.

- **Key names**: number-letter (8A), musical (Am) or number with m and d (1m). Default: 8A.
- **Pitch range**: 6%, 10% or 16%, how far your decks' pitch faders go; it sets the tempo window on the BPM page.
  Default: 6%.
- **Energy boosts**: shows the two energy moves on the BOOST page. Default: on.
- **Diagonal moves**: adds the diagonal move to the BOOST page (8A to 9B, 8B to 7A). Default: off.
- **Sounds**: a soft low note when a turn meets the end of the tempo range (40 or 240 BPM); the number dims there
  either way. Default: on.
- **Show tips**: Once shows the hint cards the first time the app opens; Always shows them every time. Default: Once.

With Energy boosts and Diagonal moves both off, the BOOST page is left out.

## How it is built

TypeScript in strict mode, for the bar's embedded JavaScript runtime. Each module has one job:

| Module | Job |
| --- | --- |
| `src/keys.ts`, `src/tempo.ts` | The rules: the wheel's moves and key names, the tempo reach and tap tempo. Pure functions |
| `src/input.ts`, `src/pages.ts` | What a control means on each page, and where OK and Hold OK go from each page. Pure functions |
| `src/front.ts`, `src/back.ts` | What each display shows, as lists of elements; `elements.ts` holds their shared parts |
| `src/wheel.ts`, `src/signs.ts`, `src/palette.ts`, `src/widths.ts` | The pixel work: the wheel pictures, the move signs, the colours, the text widths |
| `src/screen.ts` | The one way to the displays: a single request in flight, only changed elements sent, back-off on errors, and drawing that goes on when the bar refuses to clear |
| `src/hints.ts`, `src/buttons.ts` | The hint cards, each with a picture of the button it is about |
| `src/beat.ts`, `src/timer.ts` | The beating dot, and a timer that never clears one that already fired |
| `src/throttle.ts` | When a change is written to flash. Pure function |
| `src/sound.ts`, `tools/make_sounds.py` | The one sound, the soft note at the ends of the tempo range, and the script that makes it |
| `src/config.ts`, `src/store.ts` | The settings (read again every few seconds) and what is remembered between launches |
| `shared/device.ts` | The app's own small client for the bar: only the four calls it makes (draw, clear, play a sound, read settings) |
| `src/main.ts` | Wires it together: the app's state, what each control does to it, when to draw |

A few choices worth knowing:

- **The wheel is an XPM picture** in which each of the 24 keys has its own letter, so its pixels are worked out once
  and only the colour list changes. The 16 px front wheel deals each ring's pixels out evenly (six per major key,
  four per minor key), as cutting so small a circle by angle gives segments of unequal size.
- **Smooth motion comes from the firmware.** Turning the wheel plays a spark round the ring, and a swap a glow
  between the rings, from `src/animations/spin.anim`; the app only names the section to play.
- **The back display follows the front one** 200 ms after the hands are still, so turning the wheel stays quick.
- **The track is written to flash** at once, so closing the app from outside loses nothing, then at most every two
  seconds while the wheel turns, and on leaving: never on every click.
- **Nothing flashes faster than three times a second:** above 180 BPM the dot lights on every other beat.
- **It fits the bar's default 128 KiB heap.** The device library's general client loads all of the bar's API calls
  and needed 160 KiB; `shared/device.ts` sends the same requests with plain `fetch`, keeps the library for its
  types, and brought the heap's peak from about 133 KiB to 85 KiB of the 128 (emulator, firmware 1.5.1).
- **A refused clear never stops the app.** Newer firmware refuses to clear the display while a BUSY or custom timer
  runs; the new frame is drawn all the same, and the old elements are cleared once the bar allows it.
- **Until the settings arrive** (they decide how keys are named, at most 1.5 s), the display stays dark, never the
  bar's bright Loading screen; then the first tip card or the wheel comes in one step.
- **Fast turns are judged on a window:** four clicks one way within 400 ms (a brisk spin, about ten clicks a
  second) move the tempo in steps of 5, landing on multiples of 5; one slow click in between does not break it.

## Build, test, run

```sh
npm ci
npm run typecheck     # strict TypeScript
npm test              # the unit tests, on Node alone: no BUSY Bar needed
npm run build         # dist/io.github.deepshift-dev.keywheel.tgz
npm run app:install   # on a BUSY Bar connected over USB
```

The tests (`tests/`) cover the wheel's moves and names, the tempo reach at every tempo and pitch range, tap tempo,
fast and slow turns, what each control means on each page (held presses included), the hint cards (a picture on each, words that fit beside it), when changes are
written, the help lines' width, the limit note and its Setup row, and every front-display layout of every key, notation and setting fitting the 72x16
display with its margin.

## The art

`tools/make_art.py` draws `src/animations/spin.anim` frame by frame (Python 3 and Pillow) and packs it with the
BUSY Bar firmware's own encoder, `scripts/seq2anim.py` of
[busybar-firmware](https://github.com/busy-app/busybar-firmware):

```sh
BUSY_FIRMWARE_SCRIPTS=<path to busybar-firmware/scripts> python3 tools/make_art.py
```

The same script draws the app icons, the key wheel (`python3 tools/make_art.py --icons`). The wheel pictures and
move signs are drawn by the app itself (`src/wheel.ts`, `src/signs.ts`).

Letter widths are measured from the BUSY Bar's built-in fonts (SIL Open Font License 1.1, based on Ark Pixel Font,
© 2021 TakWolf, © 2024-2026 Flipper FZCO).

Emulator-tested on firmware 1.5.1 and 1.4.1.

## Support

Questions, bugs and ideas are welcome: open an issue in this repository on GitHub
(https://github.com/DeepShift-Dev/busybar-key-wheel/issues).

## License

MIT: see [LICENSE](LICENSE).
