// Stock figures from @lucasmarkes/hairline (MIT). Only the ones the page uses are imported,
// so this chunk stays small. main.ts loads it when a stock figure nears the viewport.
import { branches, cabinet, plug, relay, sieve, stack } from "@lucasmarkes/hairline";

const STOCK = { branches, cabinet, plug, relay, sieve, stack } as const;

export function mountStock(el: HTMLElement, play: boolean): void {
  const fn = STOCK[el.dataset.figure as keyof typeof STOCK];
  if (fn) fn(el, { intensity: 0.6, play, theme: "dark" });
}
