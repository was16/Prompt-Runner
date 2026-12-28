import type { ProviderId } from "@/config/providers";

export interface LlmRequest {
  model: string;
  /** From the stored template version. Never contains user input. */
  system: string;
  /** The user's instructions. */
  user: string;
  /** The JSON shape we want back. */
  output: { name: string; schema: Record<string, unknown> };
  maxOutputTokens: number;
  /** Carries the run's deadline. */
  signal: AbortSignal;
}

export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface LlmResponse {
  /** Parsed but NOT validated. `null` when the output is not JSON. */
  json: unknown;
  /** Raw model output, kept for diagnosis. */
  text: string;
  usage: LlmUsage;
}

export interface LlmProvider {
  readonly id: ProviderId;
  generate(request: LlmRequest): Promise<LlmResponse>;
}
