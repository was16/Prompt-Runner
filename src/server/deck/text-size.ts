const POINTS_PER_INCH = 72;
/** In ems. Tall enough for the text fonts on offer. */
export const LINE_HEIGHT = 1.22;
/** Lines break between words, so they are rarely full. */
const USABLE_WIDTH = 0.9;
/** Words up to this length must not be cut in two. Longer ones may be. */
const WHOLE_WORD = 16;

/** `scale` is relative to the size being chosen, for a heading above its text. */
export type Paragraph = string | { text: string; scale: number };
type Box = { w: number; h: number };

/** Rough width in ems. Overestimating only makes the text a little smaller. */
function widthInEms(text: string): number {
  let width = 0;
  for (const character of text) {
    if (character > "\u2e80") width += 1; // East Asian characters and emoji
    else if (/[ iljtfrI.,;:'|!()]/.test(character)) width += 0.36;
    else if (/[MWmw@%]/.test(character)) width += 0.95;
    else if (/[A-ZÀ-Þ]/.test(character)) width += 0.75;
    else width += 0.58;
  }
  return width;
}

const parts = (paragraph: Paragraph) =>
  typeof paragraph === "string" ? { text: paragraph, scale: 1 } : paragraph;

/** The estimated height in inches. */
export function textHeight(paragraphs: Paragraph[], width: number, size: number, spacing = 0): number {
  const points = paragraphs.map(parts).reduce((total, { text, scale }) => {
    const lineWidth = (width * POINTS_PER_INCH * USABLE_WIDTH) / (size * scale);
    const lines = Math.max(1, Math.ceil(widthInEms(text) / lineWidth));
    return total + lines * size * scale * LINE_HEIGHT + spacing;
  }, 0);
  return points / POINTS_PER_INCH;
}

function keepsWords(paragraphs: Paragraph[], width: number, size: number): boolean {
  return paragraphs.map(parts).every(({ text, scale }) =>
    text
      .split(/[\s\u2e80-\uffff]+/)
      .filter((word) => word.length <= WHOLE_WORD)
      .every((word) => widthInEms(word) * size * scale <= width * POINTS_PER_INCH),
  );
}

/**
 * The largest size at which the paragraphs fit the box, or the smallest size on offer.
 * PowerPoint's own "shrink on overflow" does nothing until someone edits the text.
 */
export function fitFontSize(paragraphs: Paragraph[], box: Box, sizes: number[], spacing = 0): number {
  const fits = (size: number) =>
    textHeight(paragraphs, box.w, size, spacing) <= box.h && keepsWords(paragraphs, box.w, size);
  return sizes.find(fits) ?? sizes[sizes.length - 1];
}
