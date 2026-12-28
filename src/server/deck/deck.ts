import { z } from "zod";

/** Providers do not enforce lengths, so the descriptions repeat them for the model. */
const slideSchema = z.object({
  title: z.string().trim().min(1).max(120).describe("Slide title, at most 120 characters"),
  bullets: z
    .array(z.string().trim().min(1).max(200).describe("One point, at most 200 characters"))
    .min(1)
    .max(6)
    .describe("1 to 6 bullet points"),
  notes: z
    .string()
    .trim()
    .max(1_000)
    .describe("Speaker notes, at most 1000 characters; an empty string if there are none"),
});

export const deckSchema = z.object({
  title: z.string().trim().min(1).max(120).describe("Deck title, at most 120 characters"),
  slides: z.array(slideSchema).min(1).max(12).describe("1 to 12 slides"),
});

export type Deck = z.infer<typeof deckSchema>;

export function deckToText(deck: Deck): string {
  const slides = deck.slides.map((slide, index) =>
    [
      `${index + 1}. ${slide.title}`,
      ...slide.bullets.map((bullet) => `- ${bullet}`),
      ...(slide.notes ? [`Notes: ${slide.notes}`] : []),
    ].join("\n"),
  );
  return [deck.title, ...slides].join("\n\n");
}
