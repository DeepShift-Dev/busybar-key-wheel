// The pages, and where OK and Hold OK go from each.
import type { Config } from "./config.ts";

export type Page = "mix" | "boost" | "bpm";

/** MIX and BPM always; BOOST only when one of the bolder moves is switched on. */
export function pagesFor(config: Config): Page[] {
  return config.boosts || config.diagonal ? ["mix", "boost", "bpm"] : ["mix", "bpm"];
}

/**
 * OK: MIX and BOOST, the pages used most, back and forth. With no BOOST page, MIX and BPM instead, so OK always moves
 * somewhere. From BPM, back to MIX.
 */
export function okTarget(page: Page, config: Config): Page {
  if (page !== "mix") return "mix";
  return pagesFor(config).includes("boost") ? "boost" : "bpm";
}

/** Hold OK: straight to BPM, and from BPM back to MIX. */
export function holdTarget(page: Page): Page {
  return page === "bpm" ? "mix" : "bpm";
}
