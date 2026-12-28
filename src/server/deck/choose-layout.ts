import type { Item, Layout, Slide } from "@/server/deck/deck";

/** What each layout can show without looking broken. Lengths are in characters. */
const RULES: Record<Exclude<Layout, "bullets">, { min: number; max: number; label: (label: string) => boolean }> = {
  numbers: { min: 1, max: 4, label: (label) => label.length <= 14 && /\p{N}/u.test(label) },
  cards: { min: 2, max: 6, label: () => true },
  timeline: { min: 2, max: 6, label: (label) => label.length <= 24 },
};

/** The model's choice, or bullets when the items do not suit it. */
export function chooseLayout({ layout, items }: Pick<Slide, "layout" | "items">): Layout {
  if (layout === "bullets") return layout;
  const { min, max, label } = RULES[layout];
  const suits = ({ label: text }: Item) => text !== "" && label(text);
  return items.length >= min && items.length <= max && items.every(suits) ? layout : "bullets";
}
