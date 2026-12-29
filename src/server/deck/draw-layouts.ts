import type PptxGenJS from "pptxgenjs";

import type { Item, Layout } from "@/server/deck/deck";
import { BODY, type Design } from "@/server/deck/design";
import { fitFontSize, LINE_HEIGHT, type Paragraph, textHeight } from "@/server/deck/text-size";

type PptxSlide = PptxGenJS.Slide;
type Box = { x: number; y: number; w: number; h: number };
type Draw = (slide: PptxSlide, items: Item[], design: Design) => void;

/** Text stays at 12 points or more, except for long texts in wide scripts such as Chinese. */
const SIZES = [28, 26, 24, 22, 20, 18, 16, 14, 13, 12, 11, 10, 9];
const upTo = (size: number) => SIZES.filter((value) => value <= size);

const GAP = 0.2;
const PADDING = 0.18;
const SIDE_PADDING = 0.25;
/** A single row of boxes keeps this height, so a slide with little text does not look empty. */
const ROW_HEIGHT = 3.7;
const LABEL_SCALE = 1.15;
const POINTS_PER_INCH = 72;

const inner = ({ w, h }: { w: number; h: number }) => ({ w: w - 2 * SIDE_PADDING, h: h - 2 * PADDING });
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Splits an area into rows of equal boxes that fill the width. */
function grid(columns: number[], area: Box): Box[] {
  const h = (area.h - GAP * (columns.length - 1)) / columns.length;
  return columns.flatMap((count, row) => {
    const w = (area.w - GAP * (count - 1)) / count;
    return Array.from({ length: count }, (_, column) => ({
      x: area.x + column * (w + GAP),
      y: area.y + row * (h + GAP),
      w,
      h,
    }));
  });
}

function panel(slide: PptxSlide, box: Box, { colors }: Design) {
  slide.addShape("rect", {
    ...box,
    fill: { color: colors.surface },
    line: { color: colors.border, width: 1 },
  });
  slide.addShape("rect", { ...box, w: 0.07, fill: { color: colors.accent } });
}

const textBox = (box: Box, { body, colors }: Design) => ({
  x: box.x + SIDE_PADDING,
  y: box.y + PADDING,
  ...inner(box),
  margin: 0,
  fontFace: body,
  color: colors.text,
});

const drawBullets: Draw = (slide, items, design) => {
  const { colors } = design;
  const indent = 20;
  const spacing = items.length > 4 ? 8 : 18;
  const lines = items.map(({ label, text }) => (label ? `${label}: ${text}` : text));
  const available = inner(BODY);
  const width = available.w - indent / POINTS_PER_INCH;
  const size = fitFontSize(
    lines,
    { w: width, h: available.h },
    upTo(items.length > 3 ? 24 : 28),
    spacing,
  );
  const needed = textHeight(lines, width, size, spacing) + 2 * PADDING;
  const box = { ...BODY, h: clamp(needed, ROW_HEIGHT, BODY.h) };
  panel(slide, box, design);
  slide.addText(
    items.flatMap(({ label, text }) => {
      const paragraph = { bullet: { indent }, paraSpaceAfter: spacing };
      return label
        ? [
            { text: `${label}: `, options: { ...paragraph, bold: true, color: colors.ink } },
            { text, options: { breakLine: true, paraSpaceAfter: spacing } },
          ]
        : [{ text, options: { ...paragraph, breakLine: true } }];
    }),
    { ...textBox(box, design), fontSize: size, valign: "middle" },
  );
};

const drawNumbers: Draw = (slide, items, design) => {
  const { colors, heading } = design;
  const [first] = grid([items.length], BODY);
  const { w } = inner(first);
  const figureHeight = 1;
  // One line each, and the same size for all.
  const figureSize = Math.min(
    ...items.map(({ label }) =>
      [60, 54, 48, 44, 40, 36, 32, 28, 24, 20, 16, 14, 12].find(
        (size) => textHeight([label], w, size) <= (size * LINE_HEIGHT) / POINTS_PER_INCH + 0.001,
      ) ?? 12,
    ),
  );
  const captionHeight = inner(BODY).h - figureHeight;
  const size = Math.min(
    ...items.map(({ text }) => fitFontSize([text], { w, h: captionHeight }, upTo(24))),
  );
  const needed = Math.max(...items.map(({ text }) => textHeight([text], w, size)));
  const area = { ...BODY, h: clamp(figureHeight + needed + 2 * PADDING, ROW_HEIGHT, BODY.h) };
  grid([items.length], area).forEach((box, index) => {
    const { label, text } = items[index];
    const content = textBox(box, design);
    panel(slide, box, design);
    slide.addText(label, {
      ...content,
      h: figureHeight,
      fontFace: heading,
      fontSize: figureSize,
      bold: true,
      color: colors.accent,
      valign: "middle",
    });
    slide.addText(text, {
      ...content,
      y: content.y + figureHeight,
      h: content.h - figureHeight,
      fontSize: size,
      valign: "top",
    });
  });
};

const CARD_ROWS: Record<number, number[]> = { 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3] };

const drawCards: Draw = (slide, items, design) => {
  const { colors, heading } = design;
  const rows = CARD_ROWS[items.length];
  const spacing = 4;
  const paragraphs = ({ label, text }: Item): Paragraph[] => [{ text: label, scale: LABEL_SCALE }, text];
  const largest = grid(rows, BODY);
  const size = Math.min(
    ...items.map((item, index) =>
      fitFontSize(paragraphs(item), inner(largest[index]), upTo(24), spacing),
    ),
  );
  const needed = Math.max(
    ...items.map((item, index) => textHeight(paragraphs(item), inner(largest[index]).w, size, spacing)),
  );
  const rowHeight = clamp(needed + 2 * PADDING, rows.length === 1 ? ROW_HEIGHT : 2.1, largest[0].h);
  const area = { ...BODY, h: rowHeight * rows.length + GAP * (rows.length - 1) };
  grid(rows, area).forEach((box, index) => {
    const { label, text } = items[index];
    panel(slide, box, design);
    slide.addText(
      [
        {
          text: label,
          options: {
            bold: true,
            color: colors.ink,
            fontFace: heading,
            fontSize: Math.round(size * LABEL_SCALE),
            breakLine: true,
            paraSpaceAfter: spacing,
          },
        },
        { text, options: { fontSize: size } },
      ],
      { ...textBox(box, design), valign: "top" },
    );
  });
};

const drawTimeline: Draw = (slide, items, design) => {
  const { colors, heading, body } = design;
  const columns = grid([items.length], BODY);
  const { w } = columns[0];
  const labelHeight = 0.75;
  const lineY = BODY.y + labelHeight + 0.3;
  const dot = 0.26;
  const boxTop = lineY + 0.4;
  const padding = 0.15;
  const textWidth = w - 2 * padding;
  const available = BODY.y + BODY.h - boxTop - 2 * padding;

  const labels = items.map(({ label }) => label);
  const labelSize = Math.min(
    ...labels.map((label) => fitFontSize([label], { w, h: labelHeight }, upTo(22))),
  );
  const size = Math.min(
    ...items.map(({ text }) => fitFontSize([text], { w: textWidth, h: available }, upTo(22))),
  );
  const needed = Math.max(...items.map(({ text }) => textHeight([text], textWidth, size)));
  const h = clamp(needed + 2 * padding, 2.4, available + 2 * padding);

  slide.addShape("rect", {
    x: BODY.x,
    y: lineY - 0.02,
    w: BODY.w,
    h: 0.04,
    fill: { color: colors.accentLight },
  });
  columns.forEach(({ x }, index) => {
    slide.addText(items[index].label, {
      x,
      y: BODY.y,
      w,
      h: labelHeight,
      margin: 0,
      fontFace: heading,
      fontSize: labelSize,
      bold: true,
      color: colors.accent,
      valign: "bottom",
    });
    slide.addShape("ellipse", {
      x,
      y: lineY - dot / 2,
      w: dot,
      h: dot,
      fill: { color: colors.accent },
      line: { color: colors.surface, width: 2 },
    });
    slide.addShape("rect", {
      x,
      y: boxTop,
      w,
      h,
      fill: { color: colors.surface },
      line: { color: colors.border, width: 1 },
    });
    slide.addText(items[index].text, {
      x: x + padding,
      y: boxTop + padding,
      w: textWidth,
      h: h - 2 * padding,
      margin: 0,
      fontFace: body,
      fontSize: size,
      color: colors.text,
      valign: "top",
    });
  });
};

export const DRAW: Record<Layout, Draw> = {
  bullets: drawBullets,
  numbers: drawNumbers,
  cards: drawCards,
  timeline: drawTimeline,
};
