# P3 — Run a prompt

**Status:** approved and implemented
**Depends on:** [P0 — Foundations](P0-foundations.md), [P2 — Template admin](P2-template-admin.md)

## 1. Context

A user picks a template, types instructions and submits. The server sends both to the template's provider, checks the answer against a schema and shows it as text. This story builds the provider layer defined in P0, the job that runs it, and the history page.

**Out of scope:** the PowerPoint file and the email (P4), the admin view of cost (P5), streaming, cancelling a run, and re-running with one click.

## 2. How it works

### Pages

| Page | Content |
| --- | --- |
| `/templates/[id]` | Banner, name, input box and **Run** button |
| `/runs/[id]` | Status, the instructions and the result or the error |
| `/runs` | The signed-in user's own runs, newest first, 20 per page |

A run opened by someone else returns a 404, except for admins. The header gains a **History** link.

### Life of a run

1. The **Run** action checks the user, the template and the input, then inserts a `runs` row with status `queued`, the current version and the template name.
2. The user is redirected to `/runs/[id]` immediately.
3. After the response is sent, the server moves the row to `running` and calls the provider.
4. It saves the result as `done` or the reason as `failed`, with tokens and cost in both cases.
5. The run page refreshes every 2 seconds until the run ends. Without JavaScript, the page offers a reload link.

Every status change is conditional on the previous status. A run therefore executes at most once, and a late result cannot overwrite a run already marked as failed.

### Job runner

**Choice:** Next.js `after()`, inside the request that created the run.

| Option | Verdict |
| --- | --- |
| `after()` | **Chosen.** No extra service or dependency, and it behaves the same locally and on Vercel |
| Workflow SDK, or another queue | Survives crashes and deployments, but adds a dependency and infrastructure for calls that usually finish within a minute or two |
| Waiting inside the request | The user stares at a blocked page and loses the result by closing it |

- **Time limit:** Vercel's free plan allows 300 seconds per function. The page sets `maxDuration = 300`, and each run gets 240 seconds for all its attempts, which leaves time to save the outcome.
- **Known weakness:** `after()` is best-effort. If the server stops mid-run, the work is lost and the row stays `running`.
- **Mitigation:** a run still unfinished 6 minutes after it was created is marked `failed` ("interrupted") the next time its owner opens the run, opens the history or starts another run. No scheduled job is needed. The user can submit again.

`executeRun(runId)` knows nothing about `after()`, so moving to a queue later changes one line.

### Structured output

Every run returns the same shape. [P6](P6-better-slides.md#structured-output) later replaced `bullets` with `layout` and `items`.

```ts
{ title: string, slides: [{ title: string, bullets: string[], notes: string }] }
```

| Field | Limit |
| --- | --- |
| `title`, slide `title` | 1–120 characters |
| `slides` | 1–12 |
| `bullets` | 1–6 per slide, 1–200 characters each |
| `notes` | 0–1,000 characters; required, but may be empty |

- Providers cannot enforce all these limits, so the field descriptions state them and Zod checks them.
- Invalid output is retried once, with the validation errors added to the user message. A second failure ends the run.
- `output_text` is rendered from the validated deck. The page shows it as plain text, never as HTML.

### Providers

| Provider | Access | JSON mode |
| --- | --- | --- |
| `mock` | None | Builds a five-slide deck from the input, always the same for the same input |
| `anthropic` | `@anthropic-ai/sdk` | JSON Schema output format |
| `openai` | `openai` | Strict JSON Schema |
| `gemini` | `@google/genai` | JSON Schema response format |
| `ollama` | `fetch` | JSON Schema in `format` |

- **Gemini replaces Mistral** from the brief. The three largest vendors plus one self-hosted option are enough for the MVP.
- **One portable schema for everyone.** Vendors accept different JSON Schema keywords. For example, Anthropic rejects length limits. `toPortableSchema` keeps only what all of them accept, and Zod enforces the rest.
- **Nothing stored at the provider.** OpenAI and Gemini keep requests by default, so their adapters turn that off.
- **Ollama** can silently cut long prompts when its context size is not set, so the adapter always sets it.
- **Configuration:** `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY` and `OLLAMA_BASE_URL`, all optional. A template whose provider is not configured fails with a clear message.

### Error messages

`runs.error` stores the error code; the page turns it into text. Provider details go to the server log only, without the user's input or the model's output.

| Code | What the user reads |
| --- | --- |
| `not_configured`, `auth`, `bad_request` | This template is not set up correctly. Ask an admin to check its provider and model. |
| `rate_limited`, `unavailable` | The AI provider is busy or unavailable. Try again in a few minutes. |
| `timeout` | The AI provider took too long. Try again, or shorten your instructions. |
| `refused` | The AI provider declined this request. Try rephrasing your instructions. |
| `truncated` | The answer was too long. Ask for fewer slides or less detail. |
| `invalid_output` | The AI provider returned an unusable answer twice. Try again. |
| `interrupted`, `internal` | The run was interrupted. Try again. |

### Usage limits

The demo login may be public, and real providers cost money.

- **Input:** 1–4,000 characters.
- **One active run per user**, enforced by a unique index, so two quick clicks cannot start two runs.
- **20 runs per user in any 24 hours.** Two requests at the same instant could exceed it by one, which is acceptable.
- **Output:** up to 16,000 tokens per attempt.

The values live in `src/config/limits.ts`.

### Cost

`src/config/llm-pricing.ts` lists the price per million input and output tokens for one or two models per provider, with the date and the official page each price came from. The prices are checked on those pages during implementation.

- `mock` and `ollama` cost zero.
- Gemini shows its paid price even when the key is on the free tier, because the app cannot tell them apart.
- When a provider fails without reporting tokens, tokens and cost stay empty.
- A model missing from the table gets a `null` cost, never zero.
- The model field in the template form suggests the models in this table.
- The figure is an estimate: it ignores discounts such as prompt caching.

## 3. Data model

One migration, no new tables:

1. `gemini` replaces `mistral` in the allowed providers.
2. A unique index on `runs (user_id)` where the status is `queued` or `running`.
3. Comments on `runs.error` (it holds a code) and `runs.cost_estimate` (US dollars).

P1 already created the `runs` table and its access rules.

## 4. Tasks

1. Write the migration, limits, price table and environment variables.
2. Build the deck schema and `deckToText`.
3. Build `LlmError`, `generateStructured`, the cost function, the registry and the `mock` adapter.
4. Build the four real adapters.
5. Build `src/server/runs/`: create, execute, expire, get and list.
6. Build the input form, the run page with refresh, and the history page.
7. Add a smoke-test script: `npm run llm:check -- <provider> <model>`.
8. Write the tests; update the README and P0.

## 5. Acceptance criteria

1. With no API keys, a user can run the seeded template and read the result as text.
2. The user reaches the run page immediately and sees the result without reloading.
3. Each run stores the exact version it used, tokens and cost. Editing the template later does not change past runs.
4. Invalid output is retried once. If it is invalid again, the run fails with a readable message and still records the tokens of both attempts.
5. A missing key, a provider error and a timeout each produce a readable message, and no provider details reach the page.
6. The history lists only the user's own runs. Another user's run returns a 404.
7. An interrupted run ends as `failed` and does not block new runs.
8. A second run while one is active, a 21st run in 24 hours, and an empty or oversized input are refused with a message. The typed text is kept.
9. User input never appears in the system prompt.
10. An inactive template cannot be run, even with a form opened before it was deactivated.
11. CI is green without any API key.

## 6. Test plan

| Suite | Covers |
| --- | --- |
| Unit: provider layer | Retry and usage totals, error mapping, cost with known, free and unknown models, deterministic `mock` |
| Unit: adapters | The request each adapter sends and how it reads success, refusal, truncation and error responses, with a fake `fetch` |
| Unit: runs | Status changes, timeout, late results |
| Integration | Criteria 1–10 through the real pages, plus the one-active-run index |
| Manual | Visual check in a browser; `llm:check` for each provider with a key available |

- The integration tests start a small fake Ollama server. This exercises invalid JSON and provider failures through the whole app, with no production code written for tests.
- API keys are removed from the test server's environment, so tests can never spend money.

## 7. Risks

- **Adapters without a real call.** Tests use responses built from the providers' documentation. Until `llm:check` runs with a real key, an adapter counts as untested against the live service, and the README says so.
- **Long answers.** Reasoning models can use many output tokens and much of the 240 seconds. The admin can choose a faster model.
- **Privacy.** Instructions are sent to the template's provider. The input page says so when the provider is an external service. On Gemini's free tier, Google may use the text to improve its products and people may read it, so the free tier is only suitable for fictional demo text.
- **Prompt injection.** A user can still try to talk the model out of its instructions. The impact is low: the model has no tools or data, and only that user sees the output.

## 8. Decisions

| # | Question | Decision |
| --- | --- | --- |
| 1 | Job runner | `after()`, accepting that a server stop loses the run and the user submits again |
| 2 | New runtime dependencies | `@anthropic-ai/sdk`, `openai` and `@google/genai`. Ollama uses `fetch`. |
| 3 | Usage limits | One active run per user and 20 runs in 24 hours |
