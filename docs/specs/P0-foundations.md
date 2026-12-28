# P0 — Foundations: folder structure and provider interface

**Status:** approved

This document fixes the two decisions every story depends on. The provider snippets show the contracts implemented in P3.

## 1. Folder structure

Folders appear when a story needs them. The tag shows which one.

```text
.
├── .github/workflows/ci.yml        P1  lint, typecheck, unit, integration
├── docs/
│   ├── PROJECT_BRIEF.md
│   └── specs/                          one file per story
├── scripts/
│   ├── ensure-local-env.mjs        P1  writes .env.local from `supabase status` if missing
│   └── bootstrap-admin.ts          P1  first admin on a hosted project
├── supabase/
│   ├── config.jsonc                P1  auth settings, sign-up disabled
│   ├── migrations/                 P1+ the only place the schema changes
│   ├── seed.sql                    P1  local-only users and demo data
│   └── templates/                  P1  invite and password-recovery emails
├── src/
│   ├── app/                            routes only: read params, call src/server, render
│   │   ├── (auth)/                 P1  login, forgot-password, set-password
│   │   ├── auth/confirm/           P1  invite and recovery links land here
│   │   └── (app)/                      signed-in area, shared header
│   │       ├── page.tsx            P1  placeholder, becomes the template picker in P3
│   │       ├── runs/               P3  history and run detail
│   │       └── admin/
│   │           ├── users/          P1
│   │           ├── templates/      P2
│   │           └── costs/          P5
│   ├── components/                     presentational; ui/ holds shadcn components
│   ├── config/
│   │   ├── env.ts                  P1  Zod-validated environment variables
│   │   ├── limits.ts               P2  input length, upload size
│   │   └── llm-pricing.ts          P3  dated price table
│   ├── lib/                            helpers safe for both client and server
│   ├── proxy.ts                    P1  session refresh (Next.js middleware)
│   └── server/                         business rules; never imported by client components
│       ├── auth/                   P1  requireUser, requireAdmin
│       ├── db/                     P1  Supabase clients, generated types
│       ├── users/                  P1  invite and list users
│       ├── templates/              P2
│       ├── llm/                    P3
│       │   ├── types.ts                LlmProvider and its data types
│       │   ├── errors.ts               LlmError
│       │   ├── registry.ts             provider id → adapter
│       │   ├── generate-structured.ts  Zod validation and the single retry
│       │   ├── cost.ts                 usage × price table
│       │   └── providers/              anthropic, openai, gemini, ollama, mock
│       ├── runs/                   P3  create, execute, list, get
│       ├── deck/                   P3  Zod deck schema, deck → text; P4 deck → pptx, file storage; P6 layouts and design
│       ├── email/                  P4  log and Resend transports
│       ├── integrations/           P5a keys in Supabase Vault: save, test, read
│       └── usage/                  P5  tokens and cost per month, template and run
└── tests/
    ├── unit/                           no network, no Docker
    └── integration/                    needs the local Supabase stack
```

Two boundaries are enforced by tooling:

- **Vendor SDKs:** an ESLint `no-restricted-imports` rule rejects LLM SDKs outside `src/server/llm/providers/`, and the `resend` SDK outside `src/server/email/`.
- **Server code:** modules in `src/server/` that touch data or secrets import `server-only`, so using one in a client component fails the build. The client that bypasses RLS cannot be imported outside `src/server/`.

## 2. The `LlmProvider` interface

```ts
// src/server/llm/types.ts
export type ProviderId = "anthropic" | "openai" | "gemini" | "ollama" | "mock";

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
```

```ts
// src/server/llm/errors.ts
export type LlmErrorCode =
  | "not_configured" // API key missing
  | "auth"           // key rejected
  | "rate_limited"
  | "timeout"
  | "unavailable"    // network failure or provider 5xx
  | "refused"        // the model declined
  | "truncated"      // hit maxOutputTokens
  | "bad_request"    // e.g. unknown model
  | "invalid_output"; // failed Zod twice; thrown by generateStructured, not by adapters

export class LlmError extends Error {
  readonly code: LlmErrorCode;
  /** Tokens already spent, so a failed run still records its cost. */
  readonly usage?: LlmUsage;
}
```

```ts
// src/server/llm/generate-structured.ts: the only entry point for the rest of the app
export function generateStructured<T>(
  provider: LlmProvider,
  request: Omit<LlmRequest, "output">,
  output: { name: string; schema: z.ZodType<T> },
): Promise<{ data: T; usage: LlmUsage | undefined }>;
```

### Who does what

| Concern | Owner |
| --- | --- |
| Translating the request, using the vendor's structured-output mode, mapping vendor errors to `LlmError` | Adapter |
| Zod validation, one retry on invalid output, adding up usage across both attempts | `generateStructured` |
| Turning an error code into a readable message | `src/server/runs/` |
| Cost estimate | `cost.ts`, from `src/config/llm-pricing.ts` |

### Decisions

1. **Adapters do not validate.** `json` is typed `unknown`, so TypeScript prevents its use before Zod has checked it. Validation and retry are written once instead of five times.
2. **`system` and `user` are separate required fields.** No API exists for merging them, which keeps user input out of the system prompt. On retry, the validation errors are added to the user message.
3. **Schema support differs between vendors.** `generateStructured` sends only the JSON Schema keywords that all vendors accept. Zod enforces the full schema afterwards.
4. **No silent fallback to `mock`.** A template whose provider has no key fails with `not_configured`. The app runs without keys because the seeded templates use `mock`.
5. **`mock` is deterministic.** It builds a valid deck from the input. It never fails: tests that need failures use a fake provider.
6. **An unknown price is `null`, not zero.** A model missing from the price table must not look free.
7. **`runs.output_text` is rendered from the validated deck.** It is not `LlmResponse.text`, so the on-screen text and the slides cannot disagree.

Streaming, tool use and multi-turn messages are left out because no MVP story needs them.

## 3. Runtime dependencies

These go beyond what the brief's stack table names explicitly. All are approved:

| Package | Story | Reason |
| --- | --- | --- |
| `@supabase/supabase-js`, `@supabase/ssr` | P1 | Supabase client and cookie sessions |
| shadcn/ui support packages (`radix-ui`, `class-variance-authority`, `cn`) | P1 | Required by the generated components |
| `@anthropic-ai/sdk`, `openai`, `@google/genai` | P3 | One per adapter; Ollama uses `fetch` |
| `resend` | P4 | Sends the results by email |
| `jszip` (development) | P4 | Tests open the generated files |

The job runner is `after()` from Next.js; the reasons are in the [P3 spec](P3-run-a-prompt.md#job-runner).
