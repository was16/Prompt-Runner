import { z } from "zod";

import { DECK_COLOR_IDS, DECK_FONT_IDS } from "@/config/deck-style";
import { LIMITS } from "@/config/limits";
import { PROVIDER_IDS } from "@/config/providers";
import { cleanLine, normalizeText } from "@/lib/text";

export const templateIdSchema = z.uuid();

export const deckColorSchema = z.enum(DECK_COLOR_IDS, "Choose a slide color.");
export const deckFontSchema = z.enum(DECK_FONT_IDS, "Choose a slide font.");

const detailsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a name.")
    .max(LIMITS.templateName, `Keep the name under ${LIMITS.templateName + 1} characters.`),
  description: z
    .string()
    .transform(cleanLine)
    .pipe(
      z
        .string()
        .max(
          LIMITS.templateDescription,
          `Keep the description within ${LIMITS.templateDescription} characters.`,
        ),
    ),
  deckColor: deckColorSchema,
  deckFont: deckFontSchema,
});

const promptSchema = z.object({
  systemPrompt: z
    .string()
    .transform(normalizeText)
    .pipe(
      z
        .string()
        .min(1, "Enter a system prompt.")
        .max(
          LIMITS.systemPrompt,
          `Keep the system prompt within ${LIMITS.systemPrompt.toLocaleString("en-US")} characters.`,
        ),
    ),
  provider: z.enum(PROVIDER_IDS, "Choose a provider."),
  model: z
    .string()
    .trim()
    .min(1, "Enter a model.")
    .max(LIMITS.model, `Keep the model within ${LIMITS.model} characters.`),
});

export const newTemplateSchema = detailsSchema.extend(promptSchema.shape);
export const templateSchema = newTemplateSchema.extend({ active: z.boolean() });

export const expectedVersionSchema = z.coerce.number().int().positive();
