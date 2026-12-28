import JSZip from "jszip";
import { expect, test, vi } from "vitest";

import { buildPptx } from "@/server/deck/build-pptx";
import { type Deck, deckSchema } from "@/server/deck/deck";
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

const deck: Deck = {
  title: "Lighthouse status",
  slides: [
    { title: "Progress", bullets: ["Design is done", "Tests start Monday"], notes: "Thank the team." },
    { title: "Q&A <open>", bullets: ['Is "late" OK?'], notes: "" },
  ],
};

const decode = (xml: string) =>
  xml.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&");
const texts = (xml: string) => [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((match) => decode(match[1]));

async function open(input: Deck, banner?: Uint8Array) {
  const file = await buildPptx(input, { templateName: "Status deck", date: "Dec 28, 2026", banner });
  const zip = await JSZip.loadAsync(file);
  const read = (path: string) => zip.file(path)?.async("string");
  const names = Object.keys(zip.files);
  const count = names.filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name)).length;
  const slides = await Promise.all(
    Array.from({ length: count }, async (_, index) => (await read(`ppt/slides/slide${index + 1}.xml`))!),
  );
  return { names, slides, read };
}

/** The text of the shape marked as the slide's title. */
const titleOf = (slide: string) => {
  const shape = slide.match(/<p:sp>[\s\S]*?<\/p:sp>/g)!.find((sp) => /<p:ph\s[^>]*type="title"/.test(sp));
  return texts(shape!).join("");
};
const fontSizes = (slide: string) => [...slide.matchAll(/ sz="(\d+)"/g)].map((m) => Number(m[1]) / 100);

test("has a cover and one slide per item, with the same titles, bullets and notes", async () => {
  const { slides, read } = await open(deck);
  expect(slides.map(titleOf)).toEqual(["Lighthouse status", "Progress", "Q&A <open>"]);
  expect(texts(slides[0])).toEqual(expect.arrayContaining(["Status deck", "Dec 28, 2026"]));
  expect(texts(slides[1])).toEqual(expect.arrayContaining(deck.slides[0].bullets));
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
  expect(cy).toBeLessThanOrEqual(2.6 * 914_400 + 1);
  expect(cx).toBeLessThanOrEqual(12 * 914_400);
  expect(names.filter((name) => /^ppt\/media\/.+/.test(name))).toHaveLength(1);
});

test("a damaged banner is left out", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { slides } = await open(deck, new Uint8Array([1, 2, 3]));
  expect(slides).toHaveLength(3);
  expect(slides[0]).not.toContain("<p:pic>");
});

test("the text gets smaller as a slide gets fuller", async () => {
  const full = { title: "T".repeat(120), bullets: Array(6).fill("word ".repeat(40).trim()), notes: "" };
  const { slides } = await open({ title: "T".repeat(120), slides: [deck.slides[0], full] });
  const [light, heavy] = [slides[1], slides[2]].map((slide) => Math.min(...fontSizes(slide).filter((s) => s !== 11)));
  expect(light).toBe(24);
  expect(heavy).toBeLessThan(18);
  expect(heavy).toBeGreaterThanOrEqual(12);
});

test("the largest text of every script fits on offer sizes", () => {
  const box = { w: 11.68, h: 4.9 };
  const sizes = [24, 22, 20, 18, 16, 14, 12, 11, 10];
  // One more step below the smallest size would be chosen if the smallest did not fit.
  for (const character of ["x", "W", "漢"]) {
    expect(fitFontSize(Array(6).fill(character.repeat(200)), box, [...sizes, 1], 8)).toBeGreaterThanOrEqual(10);
  }
});

test("control characters from the model never reach the file", async () => {
  const clean = deckSchema.parse({
    title: " A\u0000\u0007 title\nin two lines ",
    slides: [{ title: "S\ud800", bullets: ["One\u000b\tpoint"], notes: "Line 1\r\nLine\u0001 2" }],
  });
  expect(clean).toEqual({
    title: "A title in two lines",
    slides: [{ title: "S", bullets: ["One point"], notes: "Line 1\nLine 2" }],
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
