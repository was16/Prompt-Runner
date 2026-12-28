import { expect, test } from "vitest";

import { deckSchema, deckToText } from "@/server/deck/deck";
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
  expect(deckSchema.parse(json).slides).toHaveLength(5);
  expect(usage.inputTokens).toBeGreaterThan(0);
});

test("the mock is deterministic", async () => {
  expect(await generate("Same input.")).toEqual(await generate("Same input."));
});

test("renders the deck as text", () => {
  const text = deckToText({
    title: "Status",
    slides: [
      { title: "Done", bullets: ["A", "B"], notes: "Say hi" },
      { title: "Next", bullets: ["C"], notes: "" },
    ],
  });
  expect(text).toBe("Status\n\n1. Done\n- A\n- B\nNotes: Say hi\n\n2. Next\n- C");
});
