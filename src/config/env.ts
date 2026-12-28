import { z } from "zod";

/** An empty value, as in .env.example, means "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const envSchema = z
  .object({
    SUPABASE_URL: z.url(),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    SUPABASE_SECRET_KEY: z.string().min(1),
    ANTHROPIC_API_KEY: optional(z.string()),
    OPENAI_API_KEY: optional(z.string()),
    GEMINI_API_KEY: optional(z.string()),
    OLLAMA_BASE_URL: optional(z.url()),
    RESEND_API_KEY: optional(z.string()),
    EMAIL_FROM: optional(z.string()),
  })
  .refine((env) => !env.RESEND_API_KEY || env.EMAIL_FROM, {
    path: ["EMAIL_FROM"],
    error: "Required with RESEND_API_KEY",
  });

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    // Names only: a value could be a secret.
    const names = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(`Missing or invalid environment variables: ${names}. See .env.example.`);
  }
  return result.data;
}

let cached: Env | undefined;

/** Read on first use, so `next build` works without any variables set. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
