import { z } from "zod";

import { LlmError, toLlmError } from "@/server/llm/errors";
import { parseJson } from "@/server/llm/json";
import type { LlmProvider } from "@/server/llm/types";

type Options = { baseUrl: string; fetch?: typeof fetch };

/**
 * Ollama silently cuts prompts that do not fit, and its default size depends on the machine.
 * This fits our longest prompt plus the answer, and still runs on modest hardware.
 */
const CONTEXT_TOKENS = 16_384;
const MAX_OUTPUT_TOKENS = 8_192;

const responseSchema = z.object({
  message: z.object({ content: z.string() }),
  done_reason: z.string().optional(),
  prompt_eval_count: z.number().default(0),
  eval_count: z.number().default(0),
});

export function createOllamaProvider({ baseUrl, fetch = globalThis.fetch }: Options): LlmProvider {
  const url = `${baseUrl.replace(/\/+$/, "")}/api/chat`;
  return {
    id: "ollama",
    async generate({ model, system, user, output, maxOutputTokens, signal }) {
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal,
          // Only the address that an admin saved may be called.
          redirect: "error",
          body: JSON.stringify({
            model,
            stream: false,
            format: output.schema,
            messages: [
              {
                role: "system",
                // Ollama only constrains the output; the model does not see the schema by itself.
                content: `${system}\n\nAnswer with JSON that matches this schema:\n${JSON.stringify(output.schema)}`,
              },
              { role: "user", content: user },
            ],
            options: {
              num_ctx: CONTEXT_TOKENS,
              num_predict: Math.min(maxOutputTokens, MAX_OUTPUT_TOKENS),
            },
          }),
        });
        if (!response.ok) {
          const cause = new Error((await response.text()).slice(0, 500));
          throw Object.assign(cause, { status: response.status });
        }

        const body = responseSchema.parse(await response.json());
        const usage = { inputTokens: body.prompt_eval_count, outputTokens: body.eval_count };
        if (body.done_reason === "length") throw new LlmError("truncated", { usage });
        const text = body.message.content;
        return { json: parseJson(text), text, usage };
      } catch (error) {
        throw toLlmError(error, signal);
      }
    },
  };
}
