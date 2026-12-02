// Key Wheel's one sound, made by tools/make_sounds.py: a soft low note when a turn meets the end of the tempo range.
// The tempo dims there too, so the end shows with the Sounds setting off.
import { device } from "@shared/device";

/** How long the note lasts, in ms (what tools/make_sounds.py prints). */
const EDGE_MS = 90;

export interface Edge {
  /** Plays the note, unless sounds are off, or the last one is still on its way or still playing. */
  play(): void;
}

export function createEdge(app: string, enabled: () => boolean, report: (err: unknown) => void): Edge {
  let until = 0;
  let sending = false;
  return {
    play() {
      if (!enabled() || sending || Date.now() < until) return;
      sending = true;
      until = Date.now() + EDGE_MS;
      device.AudioPlay({ application_name: app, path: "sounds/edge.snd" }).then(
        () => {
          sending = false;
        },
        (err: unknown) => {
          sending = false;
          report(err);
        },
      );
    },
  };
}
