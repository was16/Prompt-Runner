import { readFileSync } from "node:fs";

import JSZip from "jszip";
import { describe, expect, test, vi } from "vitest";

import { DECK_COLORS, DECK_FONTS, deckStyle } from "@/config/deck-style";
import { buildPptx } from "@/server/deck/build-pptx";
import { chooseLayout } from "@/server/deck/choose-layout";
import { type Deck, deckSchema, type Item, type Layout, LAYOUTS } from "@/server/deck/deck";
import { deckFileName } from "@/server/deck/deck-file";
import { fitFontSize } from "@/server/deck/text-size";
import { readImageSize } from "@/server/templates/image-type";

vi.mock("@/server/db/admin-client", () => ({ createAdminClient: vi.fn() }));

/** Only the header matters here: the size is read from it. */
function png(width: number, height: number) {
  const bytes = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]).copy(bytes);
  bytes.write("IHDR", 12);
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return new Uint8Array(bytes);
}

const points = (...values: string[]): Item[] => values.map((text) => ({ label: "", text }));

const deck: Deck = {
  title: "Lighthouse status",
  slides: [
    { title: "Progress", layout: "bullets", items: points("Design is done", "Tests start Monday"), notes: "Thank the team." },
    { title: "Q&A <open>", layout: "bullets", items: points('Is "late" OK?'), notes: "" },
  ],
};

const decode = (xml: string) =>
  xml.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
const texts = (xml: string) => [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((match) => decode(match[1]));

const STYLE = deckStyle("green", "outfit-inter");

async function open(input: Deck, banner?: Uint8Array, style = STYLE) {
  const file = await buildPptx(input, { templateName: "Status deck", date: "Dec 28, 2026", style, banner });
  const zip = await JSZip.loadAsync(file);
  const read = (path: string) => zip.file(path)?.async("string");
  const names = Object.keys(zip.files);
  const count = names.filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name)).length;
  const slides = await Promise.all(
    Array.from({ length: count }, async (_, index) => (await read(`ppt/slides/slide${index + 1}.xml`))!),
  );
  const bytes = async (path: string) => zip.file(path)!.async("nodebuffer");
  return { names, slides, read, bytes };
}

/** The text of the shape marked as the slide's title. */
const titleOf = (slide: string) => {
  const shape = slide.match(/<p:sp>[\s\S]*?<\/p:sp>/g)!.find((sp) => /<p:ph\s[^>]*type="title"/.test(sp));
  return texts(shape!).join("");
};
const withoutPageNumber = (slide: string) =>
  slide.replace(/<p:sp>(?:(?!<\/p:sp>)[\s\S])*type="sldNum"[\s\S]*?<\/p:sp>/, "");
const fontSizes = (slide: string) =>
  [...withoutPageNumber(slide).matchAll(/ sz="(\d+)"/g)].map((match) => Number(match[1]) / 100);

test("has a cover and one slide per item, with the same titles, bullets and notes", async () => {
  const { slides, read } = await open(deck);
  expect(slides.map(titleOf)).toEqual(["Lighthouse status", "Progress", "Q&A <open>"]);
  expect(texts(slides[0])).toEqual(expect.arrayContaining(["Status deck", "Dec 28, 2026"]));
  expect(texts(slides[1])).toEqual(expect.arrayContaining(["Design is done", "Tests start Monday"]));
  expect(texts(slides[2])).toContain('Is "late" OK?');
  expect(texts((await read("ppt/notesSlides/notesSlide2.xml"))!)).toContain("Thank the team.");
});

test.each([
  ["wide", 2_000, 200],
  ["tall", 100, 1_000],
])("a %s banner keeps its proportions and stays in its area", async (_name, width, height) => {
  const { slides, names } = await open(deck, png(width, height));
  const picture = /<p:pic>[\s\S]*?<\/p:pic>/.exec(slides[0])![0];
  const [, cx, cy] = /<a:ext cx="(\d+)" cy="(\d+)"/.exec(picture)!.map(Number);
  expect(cx / cy).toBeCloseTo(width / height, 2);
  expect(cy).toBeLessThanOrEqual(3.4 * 914_400 + 1);
  expect(cx).toBeLessThanOrEqual(13.33 * 914_400 + 1);
  expect(names.filter((name) => /^ppt\/media\/.+/.test(name))).toHaveLength(1);
});

test("a damaged banner is left out", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { slides } = await open(deck, new Uint8Array([1, 2, 3]));
  expect(slides).toHaveLength(3);
  expect(slides[0]).not.toContain("<p:pic>");
});

/** The label suits its layout, so the layout is not replaced by bullets. */
const LABEL = { bullets: 60, numbers: 14, cards: 60, timeline: 24 };
const MOST = { bullets: 6, numbers: 4, cards: 6, timeline: 6 };
const WORDS = "The supplier confirms every delivery date before Friday, and the team tests it. ".repeat(3);

const oneSlide = (layout: Layout, items: Item[], title = "Title") => ({
  title: "Deck",
  slides: [{ title, layout, items, notes: "" }],
});

/** Position and size of every shape, in inches. */
const shapes = (slide: string) =>
  [...withoutPageNumber(slide).matchAll(/<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"/g)]
    .map((match) => match.slice(1).map((value) => Number(value) / 914_400))
    .filter(([, , w, h]) => w > 0 && h > 0);

describe.each(LAYOUTS)("%s", (layout) => {
  const counts = Array.from({ length: MOST[layout] }, (_, index) => index + 1);

  test.each(counts)("keeps the content of %i items, in order", async (count) => {
    const items = Array.from({ length: count }, (_, index) => ({
      label: `${index + 1} <L>`,
      text: `Text & ${index + 1}`,
    }));
    const { slides } = await open(oneSlide(layout, items));
    const written = texts(slides[1]).map((text) => text.replace(/: $/, ""));
    for (const kind of ["label", "text"] as const) {
      const wanted = items.map((item) => item[kind]);
      expect(written.filter((text) => wanted.includes(text))).toEqual(wanted);
    }
  });

  test("the most text stays inside the slide at a readable size", async () => {
    const items = Array.from({ length: MOST[layout] }, () => ({
      label: `1${"n".repeat(LABEL[layout] - 1)}`,
      text: WORDS.slice(0, 200).trim(),
    }));
    expect(chooseLayout({ layout, items })).toBe(layout);
    const { slides } = await open(oneSlide(layout, items, "T".repeat(120)));
    expect(Math.min(...fontSizes(slides[1]))).toBeGreaterThanOrEqual(12);
    expect(shapes(slides[1]).length).toBeGreaterThan(1);
    for (const [x, y, w, h] of shapes(slides[1])) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(13.34);
      // The footer starts at 6.95 inches.
      expect(y + h).toBeLessThanOrEqual(6.9);
    }
  });

  test("little text is larger than much text", async () => {
    const make = async (text: string) => {
      const items = [1, 2].map((label) => ({ label: `${label}`, text }));
      return Math.min(...fontSizes((await open(oneSlide(layout, items))).slides[1]));
    };
    expect(await make("Short")).toBeGreaterThanOrEqual(20);
    expect(await make("漢".repeat(200))).toBeLessThan(await make("Short"));
  });
});

test("items that do not suit their layout are drawn as bullets", async () => {
  const items = points("No figure here");
  const [wrong, bullets] = await Promise.all([
    open(oneSlide("numbers", items)),
    open(oneSlide("bullets", items)),
  ]);
  expect(wrong.slides[1]).toBe(bullets.slides[1]);
});

test("a point with a label keeps its bullet", async () => {
  const items = [{ label: "Design", text: "Done" }, { label: "", text: "Tests" }];
  const { slides } = await open(oneSlide("bullets", items));
  const paragraphs = slides[1].match(/<a:p>[\s\S]*?<\/a:p>/g)!.filter((xml) => /Design|Tests/.test(xml));
  expect(paragraphs).toHaveLength(2);
  for (const xml of paragraphs) {
    expect(xml.match(/<a:pPr/g)).toHaveLength(1);
    expect(xml).toContain("<a:buChar");
  }
});

describe("style", () => {
  test.each(DECK_COLORS.map(({ id }) => id))("%s is used on the cover and the slides", async (id) => {
    const style = deckStyle(id, "arial");
    const { slides } = await open(oneSlide("numbers", [{ label: "62%", text: "Spent" }]), undefined, style);
    expect(slides[0]).toContain(style.color.dark);
    expect(slides[1]).toContain(style.color.accent);
  });

  test.each(DECK_FONTS)("$label is used and travels with the file", async ({ id, heading, body }) => {
    const { slides, names, read, bytes } = await open(deck, undefined, deckStyle("blue", id));
    expect(slides[1]).toContain(`typeface="${body}"`);
    const presentation = (await read("ppt/presentation.xml"))!;
    const listed = [...presentation.matchAll(/<p:font typeface="([^"]+)"/g)].map((match) => match[1]);
    const files = names.filter((name) => name.endsWith(".fntdata"));
    if (id === "arial") {
      expect(presentation).not.toContain("embeddedFont");
      expect(files).toEqual([]);
      return;
    }
    expect(listed).toEqual([...new Set([heading, body])]);
    expect(presentation).toMatch(/<p:notesSz[^>]*\/><p:embeddedFontLst>/);
    expect(await read("[Content_Types].xml")).toContain('Extension="fntdata"');

    const relationships = (await read("ppt/_rels/presentation.xml.rels"))!;
    const entries = [
      ...presentation.matchAll(/typeface="([^"]+)"\/><p:regular r:id="([^"]+)"\/><p:bold r:id="([^"]+)"/g),
    ].flatMap(([, face, regular, bold]) => [[face, "Regular", regular], [face, "Bold", bold]]);
    expect(entries).toHaveLength(files.length);
    for (const [face, weight, relationship] of entries) {
      const target = new RegExp(`Id="${relationship}"[^>]*Target="([^"]+)"`).exec(relationships)![1];
      const eot = await bytes(`ppt/${target}`);
      const font = readFileSync(`assets/fonts/${face}-${weight}.ttf`);
      expect(eot.readUInt32LE(0)).toBe(eot.length);
      expect(eot.readUInt32LE(4)).toBe(font.length);
      expect(eot.readUInt32LE(28)).toBe(weight === "Bold" ? 700 : 400);
      // Zero means that the license lets anyone embed and install the font.
      expect(eot.readUInt16LE(32)).toBe(0);
      expect(eot.readUInt16LE(34)).toBe(0x504c);
      expect(eot.toString("utf16le", 84, 84 + eot.readUInt16LE(82))).toBe(face);
      expect(eot.subarray(-font.length).equals(font)).toBe(true);
    }
  });
});

test("a cover without a banner still has a dark area", async () => {
  const { slides } = await open(deck);
  expect(slides[0]).toContain(STYLE.color.dark);
  expect(slides[0]).not.toContain("<p:pic>");
});

test("the size estimate leaves room for every script", () => {
  const box = { w: 3.3, h: 1.8 };
  const sizes = [24, 18, 12, 9];
  const [latin, wide] = ["x", "漢"].map((character) =>
    fitFontSize([`${character.repeat(9)} `.repeat(20)], box, sizes),
  );
  expect(wide).toBeLessThan(latin);
  expect(fitFontSize(["one"], box, sizes)).toBe(24);
  // A long word is not cut in two just to use a larger size.
  expect(fitFontSize(["responsibility"], { w: 1.5, h: 2 }, sizes)).toBe(12);
});

test("control characters from the model never reach the file", async () => {
  const clean = deckSchema.parse({
    title: " A\u0000\u0007 title\nin two lines ",
    slides: [{ title: "S\ud800", layout: "bullets", items: [{ label: "A\u0002:", text: "One\u000b\tpoint" }], notes: "Line 1\r\nLine\u0001 2" }],
  });
  expect(clean).toEqual({
    title: "A title in two lines",
    slides: [{ title: "S", layout: "bullets", items: [{ label: "A", text: "One point" }], notes: "Line 1\nLine 2" }],
  });
  const { slides } = await open(clean);
  for (const slide of slides) expect(slide).not.toMatch(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/);
  expect(() => deckSchema.parse({ ...clean, title: "\u0007" })).toThrow();
});

test.each([
  ["Lighthouse: status / week 3", "Lighthouse-status-week-3.pptx"],
  ["Situação do projeto", "Situacao-do-projeto.pptx"],
  ['../../"evil"\r\n', "evil.pptx"],
  ["漢字", "deck.pptx"],
])("%s becomes a safe file name", (title, expected) => {
  expect(deckFileName(title)).toBe(expected);
});

test("reads the size of a JPEG behind other segments", () => {
  const jpeg = [
    [0xff, 0xd8],
    [0xff, 0xe0, 0, 4, 1, 2],
    [0xff, 0xc4, 0, 3, 9],
    [0xff, 0xff, 0xc2, 0, 11, 8, 0x01, 0x00, 0x02, 0x00, 3, 0, 0],
  ].flat();
  expect(readImageSize(new Uint8Array(jpeg))).toEqual({ width: 512, height: 256 });
  expect(readImageSize(new Uint8Array(jpeg.slice(0, 14)))).toBeNull();
  expect(readImageSize(png(0, 5))).toBeNull();
});
