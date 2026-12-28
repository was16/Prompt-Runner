import { expect, test } from "vitest";

import { chooseLayout } from "@/server/deck/choose-layout";
import { deckSchema, deckToText, type Layout } from "@/server/deck/deck";
import { createMockProvider } from "@/server/llm/providers/mock";

const mock = createMockProvider();
const generate = (user: string) =>
  mock.generate({
    model: "mock-deck",
    system: "Be brief.",
    user,
    output: { name: "deck", schema: {} },
    maxOutputTokens: 100,
    signal: new AbortController().signal,
  });

test.each([
  ["one word", "Hello"],
  ["several sentences", "Design is done. Testing starts Monday!\nThe supplier is late. We need a decision."],
  ["the longest input without spaces", "x".repeat(4_000)],
  ["many short lines", "a\n".repeat(2_000)],
  ["emoji", "🚀".repeat(1_000)],
])("the mock deck is valid for %s", async (_name, input) => {
  const { json, usage } = await generate(input);
  const { slides } = deckSchema.parse(json);
  // Every layout is really drawn, never replaced by the fallback.
  expect(slides.map(chooseLayout)).toEqual(["bullets", "numbers", "cards", "timeline", "bullets"]);
  expect(usage.inputTokens).toBeGreaterThan(0);
});

test("the mock is deterministic", async () => {
  expect(await generate("Same input.")).toEqual(await generate("Same input."));
});

test("renders the deck as text", () => {
  const text = deckToText({
    title: "Status",
    slides: [
      {
        title: "Done",
        layout: "cards",
        items: [{ label: "8 January", text: "A" }, { label: "", text: "B" }],
        notes: "Say hi",
      },
      { title: "Next", layout: "bullets", items: [{ label: "", text: "C" }], notes: "" },
    ],
  });
  expect(text).toBe("Status\n\n1. Done\n- 8 January: A\n- B\nNotes: Say hi\n\n2. Next\n- C");
});

const labels = (...values: string[]) => values.map((label) => ({ label, text: "Text" }));

test.each<[string, Layout, string[], Layout]>([
  ["figures", "numbers", ["68%", "R$ 310 mil"], "numbers"],
  ["a figure without a number", "numbers", ["68%", "High"], "bullets"],
  ["a figure that is too long", "numbers", ["68% of the whole project"], "bullets"],
  ["too many figures", "numbers", ["1", "2", "3", "4", "5"], "bullets"],
  ["named items", "cards", ["Late supplier", "New API"], "cards"],
  ["a single card", "cards", ["Late supplier"], "bullets"],
  ["a card without a name", "cards", ["Late supplier", ""], "bullets"],
  ["dated steps", "timeline", ["8 January", "26 to 30 January"], "timeline"],
  ["a step without a date", "timeline", ["8 January", ""], "bullets"],
  ["a date that is too long", "timeline", ["8 January", "Some time after the end of January"], "bullets"],
  ["plain points", "bullets", ["", ""], "bullets"],
])("layout for %s", (_name, layout, values, expected) => {
  expect(chooseLayout({ layout, items: labels(...values) })).toBe(expected);
});

test("cleans labels and refuses unknown layouts", () => {
  const slide = { title: "S", layout: "cards", items: [{ label: " Risk\n: ", text: "T" }], notes: "" };
  expect(deckSchema.parse({ title: "D", slides: [slide] }).slides[0].items[0].label).toBe("Risk");
  expect(deckSchema.safeParse({ title: "D", slides: [{ ...slide, layout: "chart" }] }).success).toBe(false);
});
