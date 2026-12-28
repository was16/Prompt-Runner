import { GoogleGenAI } from "@google/genai";

import { LlmError, toLlmError } from "@/server/llm/errors";
import { parseJson } from "@/server/llm/json";
import type { LlmProvider } from "@/server/llm/types";

/**
 * Most Gemini models think at length by default, which makes a deck slow and can use up the
 * output limit. The Flash-Lite models already default to less than "low".
 */
const thinkingLevel = (model: string) =>
  model.startsWith("gemini-") && !model.includes("flash-lite") ? "low" : undefined;

type Options = { apiKey: string; fetch?: typeof fetch };

export function createGeminiProvider({ apiKey, fetch }: Options): LlmProvider {
  const client = new GoogleGenAI({ apiKey, httpOptions: { fetch } });
  return {
    id: "gemini",
    async generate({ model, system, user, output, maxOutputTokens, signal }) {
      try {
        const interaction = await client.interactions.create(
          {
            model,
            system_instruction: system,
            input: user,
            generation_config: {
              max_output_tokens: maxOutputTokens,
              thinking_level: thinkingLevel(model),
            },
            // Do not keep the user's instructions on the provider's side for later retrieval.
            store: false,
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: output.schema,
            },
          },
          {
            signal,
            // The SDK mistakes our deadline for a connection failure and would keep retrying it.
            retries: {
              strategy: "attempt-count-backoff",
              maxRetries: 2,
              // Google may ask for a minute's wait. The SDK would sleep through our deadline
              // and hide that the usage limit is reached.
              backoff: { maxInterval: 2_000 },
              retryConnectionErrors: false,
            },
          },
        );
        const usage = {
          inputTokens: interaction.usage?.total_input_tokens ?? 0,
          // Thinking is billed as output but reported separately.
          outputTokens:
            (interaction.usage?.total_output_tokens ?? 0) +
            (interaction.usage?.total_thought_tokens ?? 0),
        };
        if (interaction.status === "incomplete") throw new LlmError("truncated", { usage });
        if (interaction.status !== "completed") throw new LlmError("unavailable", { usage });
        // A finished answer without any text means the content was blocked.
        if (!interaction.output_text) throw new LlmError("refused", { usage });

        const text = interaction.output_text;
        return { json: parseJson(text), text, usage };
      } catch (error) {
        throw toLlmError(error, signal);
      }
    },
  };
}
