import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { ContentSlide } from "@/components/deck/slide";
import { LAYOUTS } from "@/server/deck/deck";
import { toPreview } from "@/server/deck/preview";

const stored = (output_json: unknown) => ({ output_json, deck_color: "violet", deck_font: "lora-inter" });

const deckWith = (layout: string, count: number) => ({
  title: "Deck title",
  slides: [
    {
      title: "Slide title",
      layout,
      items: Array.from({ length: count }, (_, index) => ({ label: `L${index}`, text: `Text ${index}` })),
      notes: "Notes",
    },
  ],
});

test.each(LAYOUTS.flatMap((layout) => [1, 2, 3, 4, 5, 6].map((count) => [layout, count] as const)))(
  "a %s slide with %i items shows all of them",
  (layout, count) => {
    const preview = toPreview(stored(deckWith(layout, count)))!;
    const html = renderToStaticMarkup(<ContentSlide preview={preview} index={0} />);
    const text = html.replace(/<[^>]*>/g, "|");
    expect(text).toContain("Slide title");
    for (let index = 0; index < count; index++) {
      expect(text).toMatch(new RegExp(`L${index}\\b`));
      expect(text).toContain(`Text ${index}`);
    }
    expect(html).toContain("#6D28D9");
  },
);

test("a layout that does not suit its items is shown as bullets, as in the file", () => {
  const deck = deckWith("numbers", 5);
  expect(toPreview(stored(deck))!.slides[0].layout).toBe("bullets");
});

test("older and damaged results have no preview", () => {
  const old = { title: "T", slides: [{ title: "S", bullets: ["One"], notes: "" }] };
  for (const value of [null, undefined, "text", {}, old]) expect(toPreview(stored(value))).toBeNull();
});

test("runs without a stored style look like their file: blue, in Arial", () => {
  const { style } = toPreview({ output_json: deckWith("cards", 2), deck_color: null, deck_font: null })!;
  expect([style.color.id, style.font.id]).toEqual(["blue", "arial"]);
});
