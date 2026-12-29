import type { CSSProperties, ReactNode } from "react";

import type { Item, Layout } from "@/server/deck/deck";
import { BODY, type Design, designOf, MARGIN, SLIDE, TITLE_BOX } from "@/server/deck/design";
import type { DeckPreview } from "@/server/deck/preview";
import { fitFontSize, type Paragraph } from "@/server/deck/text-size";

/**
 * Draws slides on the server, close to the file but not a copy of it. Lengths use the width of
 * the slide as their unit, so the same slide works as a large picture and as a thumbnail.
 */
const inches = (value: number) => `${((value / SLIDE.w) * 100).toFixed(3)}cqw`;
const points = (value: number) => inches(value / 72);
const hex = (color: string) => `#${color}`;
/** The app loads these fonts under the name of their variable version. */
const family = (name: string) => `"${name} Variable", "${name}", Arial, sans-serif`;

const PADDING = 0.22;
const GAP = 0.2;
const COLUMNS: Record<number, number> = { 1: 1, 2: 2, 3: 3, 4: 2, 5: 3, 6: 3 };
const SIZES = [26, 24, 22, 20, 18, 16, 14, 13, 12, 11, 10, 9, 8];

function Frame({ background, children }: { background: string; children: ReactNode }) {
  return (
    <div className="@container w-full">
      <div
        className="relative aspect-video overflow-hidden text-left leading-[1.22]"
        style={{ backgroundColor: hex(background) }}
      >
        {children}
      </div>
    </div>
  );
}

const box = (x: number, y: number, w: number, h: number): CSSProperties => ({
  position: "absolute",
  left: inches(x),
  top: inches(y),
  width: inches(w),
  height: inches(h),
});

export function CoverSlide({
  preview: { title, style },
  templateName,
  date,
  bannerUrl,
}: {
  preview: DeckPreview;
  templateName: string;
  date: string;
  bannerUrl: string | null;
}) {
  const { colors, heading, body } = designOf(style);
  const width = SLIDE.w - 2 * MARGIN;
  return (
    <Frame background={colors.surface}>
      <div className="overflow-hidden" style={{ ...box(0, 0, SLIDE.w, 3.4), backgroundColor: hex(colors.dark) }}>
        {bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed URLs change on every request
          <img src={bannerUrl} alt="" className="size-full object-contain" />
        ) : (
          [0.7, 1.15, 1.7, 2.35].map((h, index) => (
            <div
              key={h}
              style={{
                ...box(8.9 + index * 0.95, 3.4 - h, 0.75, h),
                backgroundColor: hex(colors.accent),
                opacity: 0.4 + index * 0.2,
              }}
            />
          ))
        )}
      </div>
      <div style={{ ...box(MARGIN, 3.7, 0.9, 0.06), backgroundColor: hex(colors.accent) }} />
      <p
        className="font-bold wrap-anywhere"
        style={{
          ...box(MARGIN, 3.95, width, 1.85),
          color: hex(colors.ink),
          fontFamily: family(heading),
          fontSize: points(fitFontSize([title], { w: width, h: 1.85 }, [44, 40, 36, 32, 28, 24, 20])),
        }}
      >
        {title}
      </p>
      <p
        style={{
          ...box(MARGIN, 6, width, 0.8),
          color: hex(colors.muted),
          fontFamily: family(body),
          fontSize: points(16),
        }}
      >
        {templateName}
        <br />
        {date}
      </p>
    </Frame>
  );
}

export function ContentSlide({ preview, index }: { preview: DeckPreview; index: number }) {
  const { title, layout, items } = preview.slides[index];
  const design = designOf(preview.style);
  const { colors, heading, body } = design;
  const Items = LAYOUTS[layout];
  return (
    <Frame background={colors.background}>
      <p
        className="flex items-center font-bold wrap-anywhere"
        style={{
          ...box(TITLE_BOX.x, TITLE_BOX.y, TITLE_BOX.w, TITLE_BOX.h),
          color: hex(colors.ink),
          fontFamily: family(heading),
          fontSize: points(fitFontSize([title], TITLE_BOX, [30, 28, 24, 20, 18, 16])),
        }}
      >
        {title}
      </p>
      <div style={{ ...box(MARGIN, 1.42, 0.9, 0.06), backgroundColor: hex(colors.accent) }} />
      <div
        style={{
          ...box(BODY.x, BODY.y, BODY.w, BODY.h),
          color: hex(colors.text),
          fontFamily: family(body),
        }}
      >
        <Items items={items} design={design} />
      </div>
      <p
        className="flex justify-between"
        style={{ ...box(MARGIN, 6.95, BODY.w, 0.3), color: hex(colors.muted), fontFamily: family(body), fontSize: points(11) }}
      >
        <span className="truncate">{preview.title}</span>
        <span>{index + 2}</span>
      </p>
    </Frame>
  );
}

type ItemsProps = { items: Item[]; design: Design };

const panelStyle = ({ colors }: Design): CSSProperties => ({
  backgroundColor: hex(colors.surface),
  border: `${inches(0.014)} solid ${hex(colors.border)}`,
  borderLeft: `${inches(0.07)} solid ${hex(colors.accent)}`,
  padding: inches(PADDING),
});

/** One size for all boxes of a slide: the largest at which each text fits its box. */
const commonSize = (texts: Paragraph[][], w: number, h: number, largest = 24) =>
  Math.min(
    ...texts.map((paragraphs) =>
      fitFontSize(paragraphs, { w: w - 2 * PADDING, h: h - 2 * PADDING }, SIZES.filter((size) => size <= largest)),
    ),
  );

function Bullets({ items, design }: ItemsProps) {
  const lines = items.map(({ label, text }) => (label ? `${label}: ${text}` : text));
  const size = commonSize([lines], BODY.w - 0.5, BODY.h - items.length * 0.12);
  return (
    <ul
      className="flex min-h-[74%] list-disc flex-col justify-center wrap-anywhere"
      style={{ ...panelStyle(design), paddingLeft: inches(0.6), gap: inches(0.12), fontSize: points(size) }}
    >
      {items.map(({ label, text }, index) => (
        <li key={index}>
          {label && <b style={{ color: hex(design.colors.ink) }}>{label}: </b>}
          {text}
        </li>
      ))}
    </ul>
  );
}

function Numbers({ items, design }: ItemsProps) {
  const w = (BODY.w - GAP * (items.length - 1)) / items.length;
  const figure = commonSize(items.map(({ label }) => [label]), w, 1 + 2 * PADDING, 44);
  const size = commonSize(items.map(({ text }) => [text]), w, BODY.h - 1);
  return (
    <Grid columns={items.length}>
      {items.map(({ label, text }, index) => (
        <div key={index} style={{ ...panelStyle(design), fontSize: points(size) }}>
          <p
            className="flex items-center font-bold"
            style={{
              height: inches(1),
              color: hex(design.colors.accent),
              fontFamily: family(design.heading),
              fontSize: points(figure >= 26 ? 44 : figure),
            }}
          >
            {label}
          </p>
          <p className="wrap-anywhere">{text}</p>
        </div>
      ))}
    </Grid>
  );
}

function Cards({ items, design }: ItemsProps) {
  const columns = COLUMNS[items.length];
  const rows = Math.ceil(items.length / columns);
  const w = (BODY.w - GAP * (columns - 1)) / columns;
  const h = (BODY.h - GAP * (rows - 1)) / rows;
  const size = commonSize(items.map(({ label, text }) => [{ text: label, scale: 1.15 }, text]), w, h);
  return (
    <Grid columns={columns} rows={rows}>
      {items.map(({ label, text }, index) => (
        <div key={index} className="wrap-anywhere" style={{ ...panelStyle(design), fontSize: points(size) }}>
          <p
            className="font-bold"
            style={{
              color: hex(design.colors.ink),
              fontFamily: family(design.heading),
              fontSize: "1.15em",
              marginBottom: "0.2em",
            }}
          >
            {label}
          </p>
          <p>{text}</p>
        </div>
      ))}
    </Grid>
  );
}

function Timeline({ items, design }: ItemsProps) {
  const w = (BODY.w - GAP * (items.length - 1)) / items.length;
  const labelSize = commonSize(items.map(({ label }) => [label]), w + 2 * PADDING, 0.75 + 2 * PADDING, 22);
  const size = commonSize(items.map(({ text }) => [text]), w, BODY.h - 1.45, 22);
  return (
    <div className="relative h-full">
      <div
        style={{ ...box(0, 1.03, BODY.w, 0.04), backgroundColor: hex(design.colors.accentLight) }}
      />
      <Grid columns={items.length} full>
        {items.map(({ label, text }, index) => (
          <div key={index} className="relative flex flex-col wrap-anywhere">
            <p
              className="flex items-end font-bold"
              style={{
                height: inches(0.75),
                color: hex(design.colors.accent),
                fontFamily: family(design.heading),
                fontSize: points(labelSize),
              }}
            >
              {label}
            </p>
            <div
              className="rounded-full"
              style={{
                width: inches(0.26),
                height: inches(0.26),
                margin: `${inches(0.17)} 0 ${inches(0.27)}`,
                backgroundColor: hex(design.colors.accent),
              }}
            />
            <p
              style={{
                ...panelStyle(design),
                borderLeft: panelStyle(design).border,
                minHeight: inches(2.4),
                fontSize: points(size),
              }}
            >
              {text}
            </p>
          </div>
        ))}
      </Grid>
    </div>
  );
}

function Grid({
  columns,
  rows = 1,
  full = false,
  children,
}: {
  columns: number;
  rows?: number;
  full?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className="grid"
      style={{
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gap: inches(GAP),
        // One row keeps this height, so a slide with little text does not look empty.
        ...(full ? { height: "100%" } : { minHeight: inches(rows === 1 ? 3.7 : 4.4) }),
      }}
    >
      {children}
    </div>
  );
}

const LAYOUTS: Record<Layout, (props: ItemsProps) => ReactNode> = {
  bullets: Bullets,
  numbers: Numbers,
  cards: Cards,
  timeline: Timeline,
};
