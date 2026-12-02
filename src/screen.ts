// The app's one way to the displays. It keeps a single request in flight, sends only the elements that changed,
// and takes away the ones a new frame no longer has.
//
// One request swaps the screen: the elements a new frame no longer has go in the same draw request, moved off the
// display (x OFF_X) under their own ids, so the bar never shows the old frame and the new one mixed, nor a moment with
// neither. The bar cannot remove an element inside a draw, so they are cleared after, which then shows nothing.
//
// After a short Back the next frame is sent whole the same way, with no clear first: firmware 1.3.1 has cleared the
// app's elements by then and 1.4.1 has not, and a clear first would leave a moment with nothing on the display. Only
// a failed draw starts from a clear display.
//
// A refused clear never stops the drawing. Firmware 1.5.1 answers 409 to every clear while a BUSY or custom timer
// runs; the new frame is then drawn all the same, the old elements stay until the bar lets them go, and the whole
// display is cleared and drawn again as soon as it does.
import type { DisplayClearParams, DisplayDrawParams } from "@busy-app/busy-lib";
import { createTimer } from "./timer.ts";

export type Element = NonNullable<DisplayDrawParams["elements"]>[number];

/** The two calls the screen makes: shared/device.ts on the bar, a stand-in in the tests. */
export interface DisplayClient {
  DisplayDraw(params: DisplayDrawParams): Promise<void>;
  DisplayClear(params: DisplayClearParams): Promise<void>;
}

export interface Timing {
  /** After a failed draw, the first wait before trying again, and the longest. */
  readonly retryFirstMs: number;
  readonly retryMaxMs: number;
  /** While the bar refuses to clear, how often it is asked again. */
  readonly clearAgainMs: number;
}

const TIMING: Timing = { retryFirstMs: 500, retryMaxMs: 8000, clearAgainMs: 3000 };

/** Where an element the new frame no longer has is moved, in the same request, before it is cleared. */
export const OFF_X = -1000;

/** A picture's text longer than this is compared by the element itself, not by its JSON. */
const BIG_PICTURE = 1000;

interface Sent {
  readonly element: Element;
  readonly json: string;
}

export interface Screen {
  /** Shows this frame. Frames asked for while one is being sent are skipped, except the newest. */
  show(frame: Element[]): void;
  /** After a short Back (firmware 1.3.1 clears the app's elements then): the next frame is sent whole, with no clear first. */
  reset(): void;
  /** Stops sending. */
  close(): void;
}

export function createScreen(app: string, client: DisplayClient, report: (err: unknown) => void, timing: Timing = TIMING): Screen {
  /** What the displays show, as far as the app knows: element id to the element last sent and its JSON. */
  let shown = new Map<string, Sent>();
  let wanted: Element[] | null = null;
  let last: Element[] | null = null;
  let busy = false;
  let closed = false;
  /** After a failed draw the displays are in an unknown state: the next frame starts from a clear display. */
  let clearFirst = false;
  /** After a short Back: every element of the next frame is sent, changed or not. */
  let whole = false;
  /** True while elements the app no longer wants may still be on the displays, because the bar refused to clear. */
  let stale = false;
  /** The wait before trying again after a failed draw, and its timer. */
  let pause = 0;
  const retry = createTimer();
  const clearAgain = createTimer();

  /** Clears the app's elements; false (said once per refusal, not on every try) when the bar refuses. */
  async function clearAll(): Promise<boolean> {
    try {
      await client.DisplayClear({ application_name: app });
      return true;
    } catch (err) {
      if (!stale) report(err);
      return false;
    }
  }

  async function send(frame: Element[]): Promise<void> {
    if (clearFirst || (stale && !clearAgain.pending)) {
      if (await clearAll()) {
        stale = false;
        shown = new Map();
      } else {
        stale = true;
        // After a reset or a failed draw the displays are unknown: draw everything again, over what is there.
        if (clearFirst) shown = new Map();
      }
      clearFirst = false;
    }
    const sendAll = whole;
    whole = false;
    const next = new Map<string, Sent>();
    const changed: Element[] = [];
    for (const element of frame) {
      const before = shown.get(element.id);
      // The very same element as last time needs no comparing: the wheel's picture is a long text.
      if (!sendAll && before !== undefined && before.element === element) {
        next.set(element.id, before);
        continue;
      }
      // A big picture is not kept as a second text either: a new element of it is a changed one.
      const json = element.type === "xpmbitmap" && element.data.length > BIG_PICTURE ? "" : JSON.stringify(element);
      next.set(element.id, { element, json });
      if (sendAll || before === undefined || json === "" || before.json !== json) changed.push(element);
    }
    const gone: string[] = [];
    const away: Element[] = [];
    shown.forEach((sent, id) => {
      if (next.has(id)) return;
      gone.push(id);
      // The element as last drawn, keeping its type (the bar refuses a change of type under the same id), moved off.
      away.push({ ...sent.element, x: OFF_X } as Element);
    });
    if (changed.length + away.length > 0) {
      await client.DisplayDraw({ application_name: app, priority: 50, elements: [...changed, ...away] });
    }
    shown = next;
    if (gone.length > 0) {
      try {
        await client.DisplayClear({ application_name: app, element_ids: gone });
      } catch (err) {
        if (!stale) report(err);
        stale = true;
      }
    }
    // Ask again later, with the newest frame, so leftovers go once the bar allows it even if nothing else changes.
    if (stale && !clearAgain.pending) {
      clearAgain.start(timing.clearAgainMs, () => {
        if (closed) return;
        if (wanted === null) wanted = last;
        void pump();
      });
    }
  }

  async function pump(): Promise<void> {
    if (busy || retry.pending) return;
    busy = true;
    while (wanted !== null && !closed) {
      const frame = wanted;
      wanted = null;
      last = frame;
      try {
        await send(frame);
        pause = 0;
      } catch (err) {
        // A draw failed and the displays are in an unknown state: start clean, after a pause that grows while it
        // keeps failing. Only the first failure in a row is said: firmware 1.5.1 refuses every draw while a timer runs.
        clearFirst = true;
        if (pause === 0) report(err);
        if (wanted === null) wanted = frame;
        pause = Math.min(timing.retryMaxMs, pause === 0 ? timing.retryFirstMs : pause * 2);
        retry.start(pause, () => void pump());
        break;
      }
    }
    busy = false;
  }

  return {
    show(frame: Element[]): void {
      wanted = frame;
      void pump();
    },
    reset(): void {
      whole = true;
    },
    close(): void {
      closed = true;
      retry.cancel();
      clearAgain.cancel();
    },
  };
}
