# P1 — Invite-only access

**Status:** approved and implemented
**Depends on:** [P0 — Foundations](P0-foundations.md)

## 1. Context

Only people invited by an admin can use Prompt Runner. This story delivers sign-in, invitations, roles and the database rules that keep each user's runs private. It also creates the project scaffold and CI.

**Out of scope:** removing users or changing roles in the UI, inviting someone directly as admin, social login, MFA, and the run pages (P3).

## 2. How it works

### Sign-in and invitations

1. An admin enters an email on `/admin/users`. The server checks the caller is an admin, then calls Supabase's `inviteUserByEmail` with the secret key.
2. Supabase creates the auth user, a trigger creates the `profiles` row with role `user`, and the invitation is emailed.
3. The link opens `/auth/confirm`, which shows an **Accept invitation** button. The token is only used when the button is pressed, because email scanners open links and would otherwise consume it.
4. The user sets a password and lands on the home page.

Later sign-ins use email and password. "Forgot password" reuses `/auth/confirm` and the set-password page.

Behaviour to get right:

- Inviting a pending user sends a new link. Inviting an active user shows "already has access".
- Links last 24 hours, the longest Supabase allows. An expired link explains that an admin can resend it.
- Login and forgot-password responses never reveal whether an email has an account.
- `/auth/confirm` accepts only the `invite` and `recovery` types and has no redirect parameter, which avoids open redirects.

### Closing public sign-up

`auth.enable_signup: false` in `supabase/config.jsonc` blocks sign-up at the API, including direct calls that bypass our UI. `auth.email.enabled` must stay `true`, because turning it off disables email login altogether.

`config.jsonc` configures the local stack only. The hosted project needs the same setting, so it goes on the deployment checklist with a test sign-up that must fail.

### Authorization layers

| Layer | Role |
| --- | --- |
| Postgres RLS | The real boundary: holds even if app code has a bug |
| `requireUser()` / `requireAdmin()` | Called by every protected page and server action; reads the role from `profiles` each time |
| `proxy.ts` | Refreshes the session and redirects signed-out visitors; not a security control |

- Checks live in pages and actions, not only in layouts, because Next.js does not re-run a layout on every navigation.
- Signed-out visitors go to `/login`. Signed-in non-admins get a 404 on `/admin/*`.
- Roles live in `profiles`, never in `user_metadata`, which users can edit themselves.
- The secret-key client bypasses RLS. It is used only in `src/server/`, after an explicit check.

### First admin

- **Local:** `supabase/seed.sql` creates `admin@example.com` and `user@example.com` with a documented, local-only password.
- **Hosted:** `npm run admin:bootstrap -- <email>` invites the address and sets its role to `admin`. It can be run again safely. The seed must never be applied to a hosted project, since its password is public.

### Local environment

`.env.example` keeps empty values, but the app still needs the local Supabase URL and keys. A `predev` script writes them to `.env.local` when that file is missing, so `supabase start && npm run dev` works on a fresh clone.

The app runs on port 3100 and Supabase on 544xx, so both can run beside other local projects. No variable is exposed to the browser, because the browser never calls Supabase directly.

## 3. Data model

P1 creates `profiles`, `prompt_templates`, `prompt_versions` and `runs`. The last three are needed now because the acceptance criteria require a test on `runs`, which references a template version. `deliveries` and Storage arrive with P4 and P2.

| Table | Columns |
| --- | --- |
| `profiles` | `user_id` PK → `auth.users` (cascade), `email` unique, `role` (`admin` / `user`, default `user`), `confirmed_at`, `created_at` |
| `prompt_templates` | `id` PK, `name`, `current_version_id` → `prompt_versions`, `banner_path`, `active`, `created_at` |
| `prompt_versions` | `id` PK, `template_id` →, `version`, `system_prompt`, `provider`, `model`, `created_by` → `profiles` (set null), `created_at`; unique (`template_id`, `version`) |
| `runs` | `id` PK, `user_id` → `profiles` (cascade), `template_version_id` →, `template_name`, `input`, `status` (`queued` / `running` / `done` / `failed`), `output_json`, `output_text`, `pptx_path`, `tokens_in`, `tokens_out`, `cost_estimate` `numeric(12,6)`, `error`, `created_at`, `started_at`, `finished_at` |

Changes from the brief's draft:

- **`profiles.confirmed_at`** separates pending from active users. The same trigger keeps it and `email` in sync with `auth.users`.
- **`runs.template_name`** is a copy taken when the run is created. The history page can show it without giving users access to `prompt_versions`, and it survives a rename.
- **Three `runs` timestamps** make it possible to detect stuck runs in P3.

### Access rules

RLS is enabled on every table, and grants are written explicitly in the migration.

| Table | Signed-out | User | Admin |
| --- | --- | --- | --- |
| `profiles` | none | read own | read all |
| `prompt_templates` | none | read active | read all |
| `prompt_versions` | none | none (system prompts are private) | read all |
| `runs` | none | read own | read all |

**Nobody writes from the browser, admins included.** All writes go through `src/server/`. A user therefore cannot change their own role or forge a run's status or cost.

Policies use `private.is_admin()`, a `security definer` function with an empty `search_path`. Querying `profiles` directly inside its own policy would cause infinite recursion.

## 4. Tasks

1. Scaffold Next.js, TypeScript (strict), Tailwind, shadcn/ui, ESLint boundary rules and Vitest; add the MIT `LICENSE`, `.gitignore` and `.env.example`.
2. Run `supabase init`; configure auth and email templates; add the `predev` script.
3. Write the migration: tables, triggers, `is_admin()`, RLS and grants. Generate database types.
4. Write the local seed: two users and one `mock` template.
5. Add `env.ts`, the Supabase clients, `requireUser`, `requireAdmin` and `proxy.ts`.
6. Build login, logout, forgot-password, confirm and set-password.
7. Build `/admin/users`: list with status, invite, resend.
8. Add the `admin:bootstrap` script.
9. Write the tests and the CI workflow.
10. Write the README: local setup, seeded accounts, deployment checklist.

## 5. Acceptance criteria

1. A sign-up call to the Supabase API with a non-invited email fails and creates no user. So does a one-time-code login.
2. An invited user can accept, set a password, sign out and sign in again.
3. Opening the invite link without pressing the button does not consume it.
4. A signed-out visitor to a protected page is redirected to `/login`.
5. A non-admin gets a 404 on `/admin/users`, and the invite action rejects them.
6. A user cannot read another user's profile or runs, or any `prompt_versions` row. An admin can.
7. A user cannot change their own role or write to `runs`.
8. On a fresh clone, after `npm install`, `npx supabase start && npm run dev` gives a working app with a seeded admin and no API keys.
9. CI is green.

## 6. Test plan

| Suite | Command | Covers |
| --- | --- | --- |
| Unit | `npm test` | `requireUser` / `requireAdmin`, invite input validation and error mapping, `env.ts` |
| Integration | `npm run test:integration` | Criteria 1–7 against local Supabase |
| Manual | — | Criterion 8, and a visual check of the pages and emails |

- **RLS tests** sign in as real users with the publishable key. The secret key is used only to prepare data, because it would bypass the rules under test.
- **Page tests** send HTTP requests with a real session cookie to the built app. This covers criteria 4 and 5 without a browser-testing dependency.
- **Invite tests** read the message from the mail catcher in the local Supabase stack.
- Integration tests need Docker, so they are separate from `npm test`. CI runs both.

## 7. Risks

- **Production email.** Supabase's built-in email service is heavily rate-limited and not meant for real recipients, so the hosted project must send through Resend SMTP. Resend needs a verified domain to reach arbitrary addresses.
- **Public demo login.** Anyone using a shared account could change its password through the Supabase API. This needs a solution before the demo is deployed; it does not block P1.
- **Seeding `auth.users` with SQL** depends on Supabase's internal schema and could break on a CLI upgrade. The CLI version is pinned, and the integration tests sign in with the seeded accounts.

## 8. Decisions

| # | Question | Decision |
| --- | --- | --- |
| 1 | Sign-in method | Email and password. Magic links would be simpler, but a public demo login needs a password. |
| 2 | Runtime dependencies | The P1 rows of the table in [P0, section 3](P0-foundations.md#3-runtime-dependencies) are approved. |
| 3 | Domain for production email | None available. In the hosted demo, invitations only reach the Resend account's own address, so demo users are created in the Supabase dashboard. The full flow works locally. |
