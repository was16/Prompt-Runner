# Prompt Runner

An invite-only web app that runs curated LLM prompts and delivers the result as text and a PowerPoint deck.

![A person types a project update, runs the template and gets the result with a PowerPoint download](docs/images/demo.gif)

Built with Next.js, TypeScript and Supabase. It runs without any API key, thanks to a built-in mock provider. All templates and data are fictional.

## Features

- **Curated prompts:** admins write the prompt and choose the provider and model. Everyone else only types instructions.
- **Several AI providers:** Anthropic, OpenAI, Google Gemini and self-hosted Ollama, behind one interface.
- **Real deliverables:** each run becomes text and an editable PowerPoint file, to download or receive by email.
- **Version history:** every prompt change is a new version, and each run records the one it used.
- **Cost tracking:** each run stores its tokens and estimated cost.
- **Invite-only access:** no public sign-up, with access rules enforced by the database.

## Run it locally

You need Node.js 24 and Docker. No API keys are required.

```bash
npm install
npx supabase start
npm run dev
```

Open <http://localhost:3100> and sign in with a seeded account. The password for both is `local-dev-password`.

| Account | Role |
| --- | --- |
| `admin@example.com` | Admin: can invite people and manage templates |
| `user@example.com` | User |

- `npm run dev` creates `.env.local` from the local Supabase stack the first time.
- Invitation and password emails are not really sent. Read them at <http://localhost:54424>.
- Runs send no email until you set a Resend key. The server log notes each email it skipped.
- The app and Supabase use non-default ports, so they can run beside other local projects.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app |
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm test` | Unit tests; no Docker needed |
| `npm run test:integration` | Builds the app and tests it against local Supabase |
| `npm run llm:check -- <provider> <model>` | Makes one real call to a provider; it may cost a few cents |
| `npm run costs` | Prints the token cost table below from the price table |
| `npx supabase db reset` | Reapplies migrations and seed |
| `npm run db:types` | Regenerates the database types after a migration |

On Windows, if Vitest reports "failed to find the runner", the terminal was opened with a lower-case drive letter. Run `cd C:\path\to\project` with a capital letter and try again.

## How access works

- **Public sign-up is off** at the Supabase API, not just hidden in the interface.
- **Row level security** decides what each person can read: users see their own runs, admins see everything.
- **Browsers never write to the database.** Every change goes through `src/server/`, which checks the caller first.
- **Invitation links need a click on a button**, so email scanners that open links do not use them up.

## How templates work

- **Every prompt change is a new version.** The database refuses to edit or delete old versions, so a past run can always show the exact prompt it used.
- **Simultaneous edits are detected.** The second admin to save gets a warning instead of overwriting the first.
- **Banners are private files.** The server checks the content of each upload and serves it through short-lived signed URLs.

## How runs work

1. The run is saved and the person sees its page right away.
2. The server calls the template's provider in the background, using Next.js `after()`.
3. The answer must match a schema. An invalid answer is retried once, then the run fails with a readable message.
4. The server builds a PowerPoint file, stores it privately and emails the text and the file to the person who started the run.
5. Tokens and estimated cost are saved, also for failed runs when the provider reports them.

A run is **Done** only when the file and the email were delivered. If either fails, the run shows as **Failed** with the reason, and the text already produced stays available.

If the server stops mid-run, the run is marked as interrupted after 6 minutes and can be submitted again. Each person can have one run in progress and 20 runs in 24 hours.

## Email

Set `RESEND_API_KEY` and `EMAIL_FROM` to email each result through [Resend](https://resend.com). Without a key, runs still finish and the file can be downloaded. Sending has not been checked with a real key yet; automated tests use a simulated Resend server.

- **Without a verified domain**, Resend delivers only to the address of your Resend account. Runs by anyone else then end as failed.
- **On a public demo, leave the key empty.** Demo accounts have invented addresses, and bounced emails harm the sender's reputation.
- Resend's free plan allows 100 emails per day, shared with the invitation emails (checked on 2026-12-28).

## AI providers

| Provider | Setting | Checked with a real call |
| --- | --- | --- |
| Mock | None, always available | Not applicable |
| Anthropic | `ANTHROPIC_API_KEY` | Not yet |
| OpenAI | `OPENAI_API_KEY` | Not yet |
| Google Gemini | `GEMINI_API_KEY` | Not yet |
| Ollama | `OLLAMA_BASE_URL` | Not yet |

Add a key to `.env.local`, restart the app and choose the provider in the template form. Automated tests run the real SDKs against simulated responses, so check a provider with `npm run llm:check` before relying on it.

- **Free option:** Gemini has a free tier for some models, such as `gemini-helium`. Google may use text sent through the free tier to improve its products, so use only fictional text there.
- **Ollama** must be reachable from the server. A model on your computer works with `npm run dev`, but not with a hosted app.

## Running costs

Prices were checked on 2026-12-28 on the official pages. Each installation pays its own bills.

**Hosting and email** can stay on free plans for a small team:

| Service | Free plan | Limit to know about |
| --- | --- | --- |
| Vercel Hobby | $0 a month | Functions stop after 300 seconds. The plan is for personal projects, so read its terms before using it at work. |
| Supabase Free | $0 a month | 1 GB of files. Projects are paused after one week without activity. |
| Resend Free | $0 a month | 100 emails a day, 3,000 a month |

**Tokens** for 100 runs a month, assuming 1,000 input and 1,500 output tokens per run. This is an estimate, not a measurement; long answers and reasoning models use more.

| Provider | Model | 100 runs |
| --- | --- | --- |
| anthropic | `claude-sonnet-5-6` | $1.70 |
| anthropic | `claude-haiku-5-5` | $0.08 |
| openai | `gpt-6.2-sol` | $1.70 |
| openai | `gpt-6-luna` | $0.08 |
| gemini | `gemini-helium` | $1.27 |
| gemini | `gemini-4-hydrogen` | $1.27 |
| ollama, mock | Any | $0.00 |

The prices are in `src/config/llm-pricing.ts`, and a test keeps this table in step with them.

## Architecture decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| **One `LlmProvider` interface**, with one adapter per vendor ([spec](docs/specs/P3-run-a-prompt.md#providers)) | Changing provider is a setting, not a code change. ESLint blocks vendor SDKs elsewhere. | Features that only one vendor offers are not used |
| **Structured output, checked with Zod** ([spec](docs/specs/P3-run-a-prompt.md#structured-output)) | The slides need a known shape. An invalid answer is retried once with the errors, then fails clearly. | A retry costs extra tokens and time |
| **Runs execute in Next.js `after()`** ([spec](docs/specs/P3-run-a-prompt.md#job-runner)) | No queue to operate, and it works the same locally and hosted | If the server stops mid-run, the person has to submit again |
| **Immutable prompt versions** ([spec](docs/specs/P2-template-admin.md)) | Any past result can be traced to the exact prompt. The database refuses edits. | Old versions stay forever |
| **Access rules in the database** ([spec](docs/specs/P1-invite-only-access.md)) | Row level security decides what each session can read, so a forgotten check in a page does not expose the runs of others. Browsers never write directly. | Rules live in SQL migrations and need their own tests |
| **`Done` means delivered** ([spec](docs/specs/P4-deliverables.md)) | A run that could not send its file or email shows as failed, and keeps the text | A problem with email makes a good answer look failed |

All specs are in [docs/specs](docs/specs).

## Host it yourself

You need a Supabase project and a place to run the app: Vercel, or any server with Node.js 24. The local stack from `npx supabase start` uses public default keys, so do not expose it to the internet.

1. Create a Supabase project and apply the schema: `npx supabase link`, then `npx supabase db push`. **Never apply `supabase/seed.sql`**: its passwords are public.
2. In the Supabase Auth settings:
   - Turn off new sign-ups, but keep the email provider on.
   - Set the site URL to the app's address.
   - Set the minimum password length to 10 and the email link expiry to 86400 seconds.
   - Configure Resend as the SMTP server.
   - Copy the invite and recovery templates from `supabase/templates/`.
3. Set the variables from `.env.example` where the app will run. Leave out the AI providers you do not use, and set a spending limit in the console of the ones you do.
4. Invite the first admin: `npm run admin:bootstrap -- you@example.com`, with the hosted `SUPABASE_URL` and `SUPABASE_SECRET_KEY` set in your shell. The script prints the project address it is using.
5. Start the app:
   - **Vercel:** import the repository and deploy.
   - **Your own server:** `npm ci`, `npm run build`, then `npm start`. Put it behind HTTPS: browsers do not keep the session cookie on a plain HTTP address.
6. Confirm that sign-up is closed. This request must fail with `signup_disabled`:

   ```bash
   curl -X POST "$SUPABASE_URL/auth/v1/signup" -H "apikey: $SUPABASE_PUBLISHABLE_KEY" \
     -H "Content-Type: application/json" -d '{"email":"stranger@example.com","password":"not-a-real-account"}'
   ```

**Without your own domain**, Resend only delivers to the address of your Resend account. Use that address for the first admin, and create other users with a password in the Supabase dashboard instead of inviting them.

## License

[MIT](LICENSE)
