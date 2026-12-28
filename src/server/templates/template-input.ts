import { z } from "zod";

import { LIMITS } from "@/config/limits";
import { PROVIDER_IDS } from "@/config/providers";

export const templateIdSchema = z.uuid();

export const detailsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a name.")
    .max(LIMITS.templateName, `Keep the name under ${LIMITS.templateName + 1} characters.`),
  active: z.boolean(),
});

export const promptSchema = z.object({
  systemPrompt: z
    .string()
    // Browsers submit line breaks as CRLF, which would make an unchanged prompt look edited.
    .transform((value) => value.replaceAll("\r\n", "\n").trim())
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

export const newTemplateSchema = promptSchema.extend({ name: detailsSchema.shape.name });

export const expectedVersionSchema = z.coerce.number().int().positive();
