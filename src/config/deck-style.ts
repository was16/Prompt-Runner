/**
 * Colors and fonts for the slides. Colors are hex values without "#", as PowerPoint wants them.
 * `accent` is also used for text, so it keeps a contrast of at least 4.5:1 on the light slides.
 */
export const DECK_COLORS = [
  { id: "graphite", label: "Graphite", accent: "404040", accentLight: "D4D4D4", dark: "1F1F1F" },
  { id: "blue", label: "Blue", accent: "2563EB", accentLight: "BFDBFE", dark: "0F1E4A" },
  { id: "green", label: "Green", accent: "1C7A54", accentLight: "BBE8D3", dark: "0C3B2A" },
  { id: "teal", label: "Teal", accent: "0F766E", accentLight: "B2E5E0", dark: "0B3B38" },
  { id: "violet", label: "Violet", accent: "6D28D9", accentLight: "DDD6FE", dark: "2E1065" },
  { id: "red", label: "Red", accent: "B91C1C", accentLight: "FECACA", dark: "4A0F0F" },
  { id: "orange", label: "Orange", accent: "C2410C", accentLight: "FED7AA", dark: "431407" },
] as const;

/** Arial is on nearly every computer, so it is not placed inside the file. */
export const DECK_FONTS = [
  { id: "outfit-inter", label: "Outfit and Inter", heading: "Outfit", body: "Inter" },
  { id: "figtree", label: "Figtree", heading: "Figtree", body: "Figtree" },
  { id: "lora-inter", label: "Lora and Inter", heading: "Lora", body: "Inter" },
  { id: "arial", label: "Arial", heading: "Arial", body: "Arial" },
] as const;

export type DeckColorId = (typeof DECK_COLORS)[number]["id"];
export type DeckFontId = (typeof DECK_FONTS)[number]["id"];
export type DeckFace = (typeof DECK_FONTS)[number]["heading" | "body"];
export type DeckStyle = { color: (typeof DECK_COLORS)[number]; font: (typeof DECK_FONTS)[number] };

export const DECK_COLOR_IDS = DECK_COLORS.map(({ id }) => id);
export const DECK_FONT_IDS = DECK_FONTS.map(({ id }) => id);
export const DEFAULT_DECK_COLOR: DeckColorId = "graphite";
export const DEFAULT_DECK_FONT: DeckFontId = "outfit-inter";

/** Runs from before colors and fonts could be chosen store neither: their files are blue, in Arial. */
export function deckStyle(color: string | null, font: string | null): DeckStyle {
  return {
    color: DECK_COLORS.find(({ id }) => id === color) ?? DECK_COLORS[1],
    font: DECK_FONTS.find(({ id }) => id === font) ?? DECK_FONTS[3],
  };
}
