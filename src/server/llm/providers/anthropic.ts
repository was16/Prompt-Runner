import Anthropic from "@anthropic-ai/sdk";

import { LlmError, toLlmError } from "@/server/llm/errors";
import { parseJson } from "@/server/llm/json";
import type { LlmProvider } from "@/server/llm/types";

type Options = { apiKey: string; fetch?: typeof fetch };

export function createAnthropicProvider({ apiKey, fetch }: Options): LlmProvider {
  const client = new Anthropic({ apiKey, fetch });
  return {
    id: "anthropic",
    async generate({ model, system, user, output, maxOutputTokens, signal }) {
      try {
        const message = await client.messages.create(
          {
            model,
            system,
            messages: [{ role: "user", content: user }],
            max_tokens: maxOutputTokens,
            output_config: { format: { type: "json_schema", schema: output.schema } },
          },
          { signal },
        );
        const usage = {
          inputTokens: message.usage.input_tokens,
          outputTokens: message.usage.output_tokens,
        };
        if (message.stop_reason === "refusal") throw new LlmError("refused", { usage });
        if (
          message.stop_reason === "max_tokens" ||
          message.stop_reason === "model_context_window_exceeded"
        ) {
          throw new LlmError("truncated", { usage });
        }
        const text = message.content
          .map((block) => (block.type === "text" ? block.text : ""))
          .join("");
        return { json: parseJson(text), text, usage };
      } catch (error) {
        throw toLlmError(error, signal);
      }
    },
  };
}
