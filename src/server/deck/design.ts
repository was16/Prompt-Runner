/** Inches, on a 13.33 × 7.5 slide. */
export const SLIDE = { w: 13.33, h: 7.5 };
export const MARGIN = 0.7;
export const WIDTH = SLIDE.w - 2 * MARGIN;
export const TITLE_BOX = { x: MARGIN, y: 0.4, w: WIDTH, h: 0.95 };
export const BODY = { x: MARGIN, y: 1.8, w: WIDTH, h: 5 };

export const FONT = "Arial";
/** Text colors keep a contrast of at least 4.5:1 on both light backgrounds. */
export const COLORS = {
  ink: "0F172A",
  text: "334155",
  muted: "64748B",
  accent: "2563EB",
  accentLight: "BFDBFE",
  dark: "0F1E4A",
  background: "F8FAFC",
  surface: "FFFFFF",
  border: "E2E8F0",
};
