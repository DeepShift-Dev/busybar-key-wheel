// The building blocks the two displays share.
import type { Element } from "./screen.ts";

export type Font = "tiny" | "small" | "bold";
export type Align = "top_left" | "top_right" | "bottom_left";
export type Display = "front" | "back";

export function text(
  id: string,
  value: string,
  font: Font,
  color: string,
  x: number,
  y: number,
  align: Align = "top_left",
  display: Display = "front",
): Element {
  return { id, type: "text", display, text: value, font, color, x, y, align };
}

export function rule(id: string, x: number, y: number, width: number, color: string, display: Display): Element {
  return {
    id,
    type: "rectangle",
    display,
    x,
    y,
    width,
    height: 1,
    fill: "solid",
    fill_colors: [color],
    border_width: 0,
    align: "top_left",
  };
}
