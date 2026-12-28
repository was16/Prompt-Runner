import type { LlmProvider } from "@/server/llm/types";

const SECTIONS = ["Overview", "Progress", "Risks", "Next steps", "Decisions needed"];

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

      const deck = {
        title: clip(sentences[0] ?? "Untitled", 120),
        slides: SECTIONS.map((title, index) => {
          const bullets = sentences
            .filter((_sentence, position) => position % SECTIONS.length === index)
            .slice(0, 6)
            .map((sentence) => clip(sentence, 200));
          return {
            title,
            bullets: bullets.length > 0 ? bullets : ["Nothing was mentioned in the instructions."],
            notes: "Sample output from the mock provider. No AI model was called.",
          };
        }),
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
