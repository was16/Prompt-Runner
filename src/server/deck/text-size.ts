const POINTS_PER_INCH = 72;
const LINE_HEIGHT = 1.2;
/** Lines break between words, so they are rarely full. */
const USABLE_WIDTH = 0.9;

/** Rough width in ems. Overestimating only makes the text a little smaller. */
function widthInEms(text: string): number {
  let width = 0;
  for (const character of text) {
    if (character > "\u2e80") width += 1; // East Asian characters and emoji
    else if (/[MWmw@%]/.test(character)) width += 0.95;
    else if (/[A-ZÀ-Þ]/.test(character)) width += 0.75;
    else width += 0.55;
  }
  return width;
}

/**
 * The largest size at which the paragraphs fit the box, or the smallest size on offer.
 * PowerPoint's own "shrink on overflow" does nothing until someone edits the text.
 */
export function fitFontSize(
  paragraphs: string[],
  box: { w: number; h: number },
  sizes: number[],
  spacing = 0,
): number {
  const fits = (size: number) => {
    const lineWidth = (box.w * POINTS_PER_INCH * USABLE_WIDTH) / size;
    const lines = paragraphs.reduce(
      (total, text) => total + Math.max(1, Math.ceil(widthInEms(text) / lineWidth)),
      0,
    );
    const height = lines * size * LINE_HEIGHT + paragraphs.length * spacing;
    return height <= box.h * POINTS_PER_INCH;
  };
  return sizes.find(fits) ?? sizes[sizes.length - 1];
}
