import type { z } from "zod";

import { LlmError } from "@/server/llm/errors";
import { toPortableSchema } from "@/server/llm/json";
import type { LlmProvider, LlmRequest, LlmUsage } from "@/server/llm/types";

const ATTEMPTS = 2;

/** The only way the rest of the app gets model output: always validated. */
export async function generateStructured<T>(
  provider: LlmProvider,
  request: Omit<LlmRequest, "output">,
  output: { name: string; schema: z.ZodType<T> },
): Promise<{ data: T; usage: LlmUsage | undefined }> {
  // Stays undefined until a provider reports tokens: unknown usage must not look like zero.
  let usage: LlmUsage | undefined;
  const add = (spent: LlmUsage | undefined) => {
    if (!spent) return;
    usage = {
      inputTokens: (usage?.inputTokens ?? 0) + spent.inputTokens,
      outputTokens: (usage?.outputTokens ?? 0) + spent.outputTokens,
    };
  };
  const schema = toPortableSchema(output.schema);
  let user = request.user;

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    let json: unknown;
    try {
      const response = await provider.generate({
        ...request,
        user,
        output: { name: output.name, schema },
      });
      add(response.usage);
      json = response.json;
    } catch (error) {
      if (!(error instanceof LlmError)) throw error;
      add(error.usage);
      throw new LlmError(error.code, { usage, status: error.status, cause: error.cause });
    }

    const result = output.schema.safeParse(json);
    if (result.success) return { data: result.data, usage };

    const problems = result.error.issues
      .slice(0, 10)
      .map((issue) => `- ${issue.path.join(".") || "answer"}: ${issue.message}`);
    user = `${request.user}\n\nYour previous answer was rejected. Answer again and fix these problems:\n${problems.join("\n")}`;
  }
  throw new LlmError("invalid_output", { usage });
}
