# Prompt Runner

Invite-only web app that runs curated LLM prompt templates and delivers text + a PowerPoint deck (Next.js + Supabase). Public portfolio project, MIT license.

**Read `docs/PROJECT_BRIEF.md` before any planning or code.** It holds the product, stack, data model, stories and definition of done.

## Commands

- `npx supabase start` — local Postgres, Auth and Storage (Docker)
- `npm run dev` — app on localhost (uses the `mock` provider by default)
- `npm run lint` · `npm run typecheck` · `npm test`
- `npx supabase db reset` — reapply migrations and seed

## Rules

- Write everything from scratch; never copy code, prompts, schemas or business rules from other projects.
- Generic, fictional content only; no client names or client prompts.
- Vendor SDKs only inside `src/server/llm/providers/`; everything else uses the `LlmProvider` interface.
- Model output must pass the Zod schema before it is used; user input never goes into the system prompt.
- Prices for cost estimates live in config, not in logic.
- No secrets in the repo (`.env.example` keeps empty values); the app must run with no API keys via `mock`.
- Business rules in `src/server/`; the UI only presents. Schema changes only via `supabase/migrations/`.
- No new runtime dependency without asking.
- Code, comments, commits and docs in English.
- Workflow per story: spec in `docs/specs/` → wait for approval → implement → tests → CI green.
- No commit, push or PR without an explicit request.