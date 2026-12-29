import type { DeckStyle } from "@/config/deck-style";

/** Inches, on a 13.33 × 7.5 slide. */
export const SLIDE = { w: 13.33, h: 7.5 };
export const MARGIN = 0.7;
export const WIDTH = SLIDE.w - 2 * MARGIN;
export const TITLE_BOX = { x: MARGIN, y: 0.4, w: WIDTH, h: 0.95 };
export const BODY = { x: MARGIN, y: 1.8, w: WIDTH, h: 5 };

/** Text colors keep a contrast of at least 4.5:1 on both light backgrounds. */
export const NEUTRALS = {
  ink: "0F172A",
  text: "334155",
  muted: "64748B",
  background: "F8FAFC",
  surface: "FFFFFF",
  border: "E2E8F0",
};

export type Design = {
  colors: typeof NEUTRALS & { accent: string; accentLight: string; dark: string };
  heading: string;
  body: string;
};

export const designOf = ({ color, font }: DeckStyle): Design => ({
  colors: { ...NEUTRALS, accent: color.accent, accentLight: color.accentLight, dark: color.dark },
  heading: font.heading,
  body: font.body,
});
