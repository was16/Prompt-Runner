import type { LlmProvider } from "@/server/llm/types";

/** One slide of each layout, so the whole design can be seen without a key. */
const SECTIONS = [
  { title: "Overview", layout: "bullets", label: "", min: 1 },
  { title: "Risks", layout: "cards", label: "Point", min: 2 },
  { title: "Next steps", layout: "timeline", label: "Step", min: 2 },
  { title: "Decisions needed", layout: "bullets", label: "", min: 1 },
];
const NOTES = "Sample output from the mock provider. No AI model was called.";

const clip = (text: string, length: number) =>
  text.length <= length ? text : `${text.slice(0, length - 1).trimEnd()}…`;

/** Rough, but good enough to make cost and usage visible in the demo. */
const countTokens = (text: string) => Math.ceil(text.length / 4);

/** Needs no key and no network. The same input always gives the same deck. */
export function createMockProvider(): LlmProvider {
  return {
    id: "mock",
    async generate({ system, user }) {
      const sentences = user
        .split(/(?<=[.!?])\s+|\n+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean);

      const sections = SECTIONS.map(({ title, layout, label, min }, index) => {
        const points = sentences
          .filter((_sentence, position) => position % SECTIONS.length === index)
          .slice(0, 6)
          .map((sentence) => clip(sentence, 200));
        while (points.length < min) points.push("Nothing more was mentioned in the instructions.");
        return {
          title,
          layout,
          items: points.map((text, position) => ({ label: label && `${label} ${position + 1}`, text })),
          notes: NOTES,
        };
      });
      const count = (value: number) => value.toLocaleString("en-US");
      const figures = {
        title: "Your instructions in numbers",
        layout: "numbers",
        items: [
          { label: count(sentences.length), text: "Sentences or lines" },
          { label: count(user.split(/\s+/).filter(Boolean).length), text: "Words" },
          { label: count(user.length), text: "Characters" },
        ],
        notes: NOTES,
      };
      const deck = {
        title: clip(sentences[0] ?? "Untitled", 120),
        slides: [sections[0], figures, ...sections.slice(1)],
      };
      const text = JSON.stringify(deck);
      return {
        json: deck,
        text,
        usage: { inputTokens: countTokens(system + user), outputTokens: countTokens(text) },
      };
    },
  };
}
