import OpenAI from "openai";

import { LlmError, toLlmError } from "@/server/llm/errors";
import { parseJson } from "@/server/llm/json";
import type { LlmProvider } from "@/server/llm/types";

type Options = { apiKey: string; fetch?: typeof fetch };

export function createOpenAiProvider({ apiKey, fetch }: Options): LlmProvider {
  const client = new OpenAI({ apiKey, fetch });
  return {
    id: "openai",
    async generate({ model, system, user, output, maxOutputTokens, signal }) {
      try {
        const response = await client.responses.create(
          {
            model,
            instructions: system,
            input: user,
            max_output_tokens: maxOutputTokens,
            // Do not keep the user's instructions on the provider's side for later retrieval.
            store: false,
            text: {
              format: { type: "json_schema", name: output.name, schema: output.schema, strict: true },
            },
          },
          { signal },
        );
        const usage = {
          inputTokens: response.usage?.input_tokens ?? 0,
          outputTokens: response.usage?.output_tokens ?? 0,
        };
        const refused = response.output.some(
          (item) =>
            item.type === "message" && item.content.some((content) => content.type === "refusal"),
        );
        const incomplete = response.incomplete_details?.reason;
        if (refused || incomplete === "content_filter") throw new LlmError("refused", { usage });
        if (response.status === "incomplete") throw new LlmError("truncated", { usage });
        if (response.status === "failed") throw new LlmError("unavailable", { usage });

        const text = response.output_text;
        return { json: parseJson(text), text, usage };
      } catch (error) {
        throw toLlmError(error, signal);
      }
    },
  };
}
