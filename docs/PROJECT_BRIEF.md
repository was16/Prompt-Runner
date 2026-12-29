# Prompt Runner — Project Brief

> Kickoff document for the coding agent. Read this before planning or writing code.

## 1. Product

**Prompt Runner** is a small, invite-only web app that lets a team run curated LLM prompts without touching an AI console. A user types short instructions, the app runs them with a stored prompt template on the chosen LLM provider, and delivers the result as **text + a PowerPoint deck**, shown on screen and sent by email.

- **Demo use case:** "turn a project update into a 5-slide status deck". Templates and data are generic and fictional.
- **Audience of the repo:** recruiters and clients reviewing a public portfolio. It must show clean LLM integration, provider independence, cost awareness and good engineering hygiene.

## 2. Hard constraints

- Written **from scratch**. Do not copy code, prompts, schemas or business rules from any other project.
- Generic product: no client names, no client prompts, no industry-specific use case.
- **Runs without API keys** thanks to a `mock` provider (default in local dev and demo).
- No secrets in the repo: only `.env.example` with empty values.
- License: **MIT**. Repository language: **English**.

## 3. Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js (App Router) + TypeScript |
| Database / Auth / Storage | Supabase (Postgres, Auth, RLS, Storage), local via Supabase CLI |
| UI | Tailwind CSS + shadcn/ui |
| LLM providers | Anthropic, OpenAI, Google Gemini, Ollama (self-hosted) + `mock`, behind one interface |
| Slides | pptxgenjs |
| Email | Resend (with a console/log transport for local dev) |
| Validation | Zod |
| Tests | Vitest |
| CI / Deploy | GitHub Actions (lint, typecheck, test) · Vercel + Supabase free tier |

Do not add other runtime dependencies without asking.

## 4. Architecture principles

1. **Provider layer:** one `LlmProvider` interface (`generate(request) → { json, text, usage }`) with one adapter per provider. The rest of the app never imports a vendor SDK directly.
2. **Structured output first:** the model returns JSON matching a Zod schema (`deck: { title, slides: [{ title, bullets[], notes }] }`). Invalid output is retried once, then the run fails with a readable error.
3. **Prompt safety:** user input always goes in the user message, never concatenated into the system prompt. Input length is limited.
4. **Business rules on the server** (`src/server/`); the UI only presents.
5. **Long work is a job:** each run is a row in `runs` with a status (`queued → running → done | failed`); the UI polls or subscribes. Pick the simplest runner that fits Vercel's limits and justify it in the spec.
6. **Prompt versioning:** editing a template creates a new version; every run records the exact version it used.
7. **Cost awareness:** every run stores tokens in/out and an estimated cost computed from a price table in config (never hard-coded in logic).

## 5. Data model (draft — refine in the P1 spec)

| Table | Purpose | Key columns |
| --- | --- | --- |
| `profiles` | User role | `user_id`, `role` (`admin` / `user`), `email` |
| `prompt_templates` | A runnable template | `id`, `name`, `description`, `current_version_id`, `banner_path`, `deck_color`, `deck_font`, `active` |
| `prompt_versions` | Immutable versions | `template_id`, `version`, `system_prompt`, `provider`, `model`, `created_by`, `created_at` |
| `runs` | One execution | `user_id`, `template_version_id`, `input`, `status`, `output_json`, `output_text`, `pptx_path`, `deck_color`, `deck_font`, `tokens_in`, `tokens_out`, `cost_estimate`, `error`, timestamps |
| `deliveries` | Email sent per run | `run_id`, `to_email`, `status`, `provider_message_id`, `sent_at` |

RLS: users see only their own runs; admins see everything. Generated files live in a private Storage bucket, served through signed URLs.

## 6. Stories (MVP = P1–P4)

**P1 — Invite-only access**
- No public sign-up. An admin invites users by email; the first admin comes from the seed.
- Acceptance: a non-invited email cannot create an account; a user cannot open admin pages or other users' runs (automated test).

**P2 — Template admin**
- Admin creates and edits templates (system prompt, provider, model) and uploads a banner image shown above the input box.
- Acceptance: each save creates a new version; banner upload is limited in type and size; the user page shows the current banner.

**P3 — Run a prompt**
- User picks a template, types instructions and submits; the run goes through the provider layer and returns validated structured output, shown as text.
- Acceptance: works end to end with the `mock` provider and no keys; provider errors and invalid JSON produce a readable message; history page lists the user's runs.

**P4 — Deliverables**
- Build a `.pptx` from the structured output (title slide with the template banner + content slides) and email the text and the file to the user.
- Acceptance: a test checks slide count and titles of a generated deck; email uses a log transport locally and Resend in production; the run page offers a download link.

**P5 — Cost and providers** (after MVP)
- Admin view of runs with tokens and estimated cost per run, per template and per month; switching a template's provider takes effect on the next run.

**P7 — Visual identity** (after MVP)
- Own look in a light and a dark theme, side menu, Settings area, slide preview, and slide colors and fonts per template and run. See the [P7 spec](specs/P7-visual-identity.md).

### Out of scope for now
Billing, multi-tenancy, chat-style conversations, file uploads as input.

## 7. Workflow (Story → Spec → Implement)

For each story:
1. Write `docs/specs/<story-id>-<slug>.md` with: context, tasks, acceptance criteria, test plan. **Wait for approval before coding.**
2. Implement in small commits.
3. Add or update tests; CI must pass.
4. Update the README if setup or usage changed.

## 8. Definition of done (whole MVP)

- `supabase start && npm run dev` runs the app with the `mock` provider and a seeded admin.
- CI green: lint, typecheck, tests (provider adapters mocked, deck generation, access rules).
- Deployed on Vercel with a demo login. **Postponed (2026-12-28):** there is no public demo for now; people host the app themselves. See the [M1 spec](specs/M1-mvp-release.md).
- README with: GIF of a run producing a deck, features, supported providers, how to run locally, **monthly running cost table** (hosting, email, tokens per provider for ~100 runs, computed from the config price table and dated), **Architecture decisions** (provider layer, structured output, job runner choice, prompt versioning), license.

## 9. First step for the agent

Read this brief, propose the folder structure, the `LlmProvider` interface and the `docs/specs/P1-invite-only-access.md` spec, then stop and wait for review.