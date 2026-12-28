import { z } from "zod";

import { cleanLine, cleanText } from "@/lib/text";

export const LAYOUTS = ["bullets", "numbers", "cards", "timeline"] as const;
export type Layout = (typeof LAYOUTS)[number];

/** The app adds the colon between a label and its text. */
const cleanLabel = (value: string) => cleanLine(value).replace(/\s*:$/, "");

/**
 * Providers do not enforce lengths, so the descriptions repeat them for the model.
 * The descriptions also carry the writing rules, which therefore apply to every template.
 * Control characters are removed here: they would make the PowerPoint file invalid.
 */
const itemSchema = z.object({
  label: z
    .string()
    .overwrite(cleanLabel)
    // A little more than the model is told, because a retry costs more than a long label.
    .max(60)
    .describe(
      "Short heading, at most 40 characters. For numbers: only the figure, such as 68% or $310K. For timeline: only the date or phase. For cards: the name of the item. For bullets: an optional lead-in, or an empty string",
    ),
  text: z
    .string()
    .overwrite(cleanLine)
    .min(1)
    .max(200)
    .describe(
      "The point itself, at most 200 characters. Do not repeat the label. Keep related facts together, such as a risk with its impact and response, or a task with its owner",
    ),
});

const slideSchema = z.object({
  title: z.string().overwrite(cleanLine).min(1).max(120).describe("Slide title, at most 120 characters"),
  layout: z
    .enum(LAYOUTS)
    .describe(
      "numbers: 1 to 4 key figures. cards: 2 to 6 named items with details, such as risks, options or workstreams. timeline: 2 to 6 dated steps in order. bullets: anything else. Use the layout that suits the content, and vary them when it does",
    ),
  items: z
    .array(itemSchema)
    .min(1)
    .max(6)
    .describe("1 to 6 items. Prefer 3 or more: merge thin topics into one slide. When the instructions list several things of the same kind, give each its own item and leave none out, especially those that are late or at risk"),
  notes: z
    .string()
    .overwrite(cleanText)
    .max(1_000)
    .describe(
      "Speaker notes, at most 1000 characters; an empty string if there are none. They only explain what the items of this slide already say. A fact that is not in an item, such as a delay or a percentage, must become an item instead",
    ),
});

export const deckSchema = z.object({
  title: z.string().overwrite(cleanLine).min(1).max(120).describe("Deck title, at most 120 characters"),
  slides: z
    .array(slideSchema)
    .min(1)
    .max(12)
    .describe(
      "1 to 12 slides, without a cover. Together their items, without counting the notes, keep every figure, date, owner, delay and consequence from the instructions. Finished work and work in progress are not mixed. Never invent facts",
    ),
});

export type Deck = z.infer<typeof deckSchema>;
export type Slide = Deck["slides"][number];
export type Item = Slide["items"][number];

export function deckToText(deck: Deck): string {
  const slides = deck.slides.map((slide, index) =>
    [
      `${index + 1}. ${slide.title}`,
      ...slide.items.map(({ label, text }) => (label ? `- ${label}: ${text}` : `- ${text}`)),
      ...(slide.notes ? [`Notes: ${slide.notes}`] : []),
    ].join("\n"),
  );
  return [deck.title, ...slides].join("\n\n");
}
