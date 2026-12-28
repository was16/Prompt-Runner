# Prompt Runner

An invite-only web app that runs curated LLM prompts and delivers the result as text and a PowerPoint deck.

> **Status:** in development. The main features work: invitations, templates, runs, PowerPoint files and email delivery. A public demo comes next.

Built with Next.js, TypeScript and Supabase. All templates and data are fictional.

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

Prices for the cost estimate are in `src/config/llm-pricing.ts`, with the date they were checked.

Specs are in [docs/specs](docs/specs).

## Deployment checklist

1. Create a Supabase project and apply the schema: `npx supabase link`, then `npx supabase db push`. **Never apply `supabase/seed.sql`**: its passwords are public.
2. In the Supabase Auth settings:
   - Turn off new sign-ups, but keep the email provider on.
   - Set the site URL to the app's address.
   - Set the minimum password length to 10 and the email link expiry to 86400 seconds.
   - Configure Resend as the SMTP server.
   - Copy the invite and recovery templates from `supabase/templates/`.
3. Set the variables from `.env.example` in the hosting provider. Leave out the AI providers you do not use, and set a spending limit in the console of the ones you do.
4. Invite the first admin: `npm run admin:bootstrap -- you@example.com`, with the hosted `SUPABASE_URL` and `SUPABASE_SECRET_KEY` set in your shell. The script prints the project address it is using.
5. Confirm that sign-up is closed. This request must fail with `signup_disabled`:

   ```bash
   curl -X POST "$SUPABASE_URL/auth/v1/signup" -H "apikey: $SUPABASE_PUBLISHABLE_KEY" \
     -H "Content-Type: application/json" -d '{"email":"stranger@example.com","password":"not-a-real-account"}'
   ```

**Without your own domain**, Resend only delivers to the address of your Resend account. Use that address for the first admin, and create demo users with a password in the Supabase dashboard instead of inviting them.

## License

[MIT](LICENSE)
