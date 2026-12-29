# Prompt Runner

An invite-only web app that runs curated LLM prompts and delivers the result as text and a PowerPoint deck.

![A person types a project update, picks a slide color, runs the template and looks through the finished slides](docs/images/demo.gif)

*Recorded with the mock provider, which only rearranges the text that was typed.*

Built with Next.js, TypeScript and Supabase. It runs without any API key, thanks to a built-in mock provider. All templates and data are fictional.

## Features

- **Curated prompts:** admins write the prompt and choose the provider and model. Everyone else only types instructions.
- **Several AI providers:** Anthropic, OpenAI, Google Gemini and self-hosted Ollama, behind one interface.
- **Real deliverables:** each run becomes text and an editable PowerPoint file, to download or receive by email. The AI picks a layout for each slide: bullets, key figures, cards or a timeline.
- **Slide style:** each template has a slide color and font, and a run can use others. The fonts travel inside the file.
- **Slide preview:** the result page shows the slides and speaker notes before you download the file.
- **Your own look:** light or dark theme, a choice of fonts and a menu that collapses.
- **Version history:** every prompt change is a new version, and each run records the one it used.
- **Keys in the app:** admins set provider and email keys on a page. They are stored encrypted and never shown again.
- **Cost tracking:** each run stores its tokens and estimated cost. Admins see them per run, template and month.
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
- Runs send no email until an admin sets up Resend in the app. The server log notes each email it skipped.
- The app and Supabase use non-default ports, so they can run beside other local projects.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app |
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm test` | Unit tests; no Docker needed |
| `npm run test:integration` | Builds the app and tests it against local Supabase |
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

## Slide fonts

The `.pptx` file carries its fonts, so readers do not need to install them. Choose Arial for a smaller file with no embedded font.

| Program | Embedded fonts |
| --- | --- |
| LibreOffice 26.8 | Checked: used without being installed |
| Microsoft PowerPoint | Not checked yet |
| Google Slides | Checked: opens with the right font. It offers the same families as Google Fonts. |

A program that cannot use them shows the same content in another font.

## Email

To email each result through [Resend](https://resend.com), open **Settings > Integrations** as an admin and enter a key and a sender address. Without them, runs still finish and the file can be downloaded. Sending has not been checked with a real key yet; automated tests use a simulated Resend server.

- **Without a verified domain**, Resend delivers only to the address of your Resend account. Runs by anyone else then end as failed.
- **For accounts with invented addresses, do not set up Resend.** Their emails bounce, which harms the sender's reputation.
- Resend's free plan allows 100 emails per day, shared with the invitation emails (checked on 2026-12-28).

## AI providers

| Provider | What to enter | Checked with a real call |
| --- | --- | --- |
| Mock | Nothing, always available | Not applicable |
| Anthropic | API key | Not yet |
| OpenAI | API key | Not yet |
| Google Gemini | API key | Yes, with `gemini-3.5-flash-lite` on 2026-12-28 |
| Ollama | Server address | Not yet |

1. Sign in as an admin and open **Settings > Integrations**.
2. Save the key, or the address of your Ollama server.
3. Press **Test connection**. It makes one small real call.
4. Choose the provider in a template. The next run uses it, without a restart.

Automated tests run the real SDKs against simulated responses, so test each provider marked "Not yet" before you rely on it.

**How keys are protected.** [Supabase Vault](https://supabase.com/docs/guides/database/vault) encrypts them, with an encryption key kept outside the database. Browsers can never read them, and the page shows only the last four characters. Whoever holds `SUPABASE_SECRET_KEY` can still read them, so guard that variable. After moving to a new Supabase project, enter the keys again.

### Free and paid models

| Provider | Model | Free tier requests | First paid tier requests |
| --- | --- | --- | --- |
| anthropic | `claude-haiku-5-5` | Not available | 4,000 a minute |
| anthropic | `claude-sonnet-5-6` | Not available | 4,000 a minute |
| openai | `gpt-6-luna` | Not available | 5,000 a minute |
| openai | `gpt-6.2-sol` | Not available | 5,000 a minute |
| gemini | `gemini-3.5-flash-lite` | 15 a minute, 500 a day | 4,000 a minute, 150,000 a day |
| gemini | `gemini-3.1-flash-lite` | 15 a minute, 500 a day | 4,000 a minute, 150,000 a day |
| gemini | `gemini-3.8-flash` | 5 a minute, 20 a day | 1,000 a minute, 10,000 a day |
| gemini | `gemini-3.6-flash` | 5 a minute, 20 a day | Not published |
| gemini | `gemini-helium` | Not published | Not published |
| gemini | `gemini-4-hydrogen` | Not published | Not published |
| gemini | `gemini-4-neon` | Not available | Not published |
| gemini | `gemini-4-carbon` | Not available | Not published |
| ollama | Any, on your own computer | Unlimited | Not applicable |

- **For free testing**, use `gemini-3.5-flash-lite`. A run normally takes one request, or two when the first answer has the wrong format.
- **Google may use text sent through the free tier** to improve its products, so use only fictional text there.
- **Limits vary by account and can change** (checked on 2026-12-28). Anthropic and OpenAI publish theirs. Google does not, so the Gemini numbers are [third-party readings](https://www.aifreeapi.com/en/posts/gemini-api-rate-limits-per-tier). [Google AI Studio](https://aistudio.google.com/rate-limit) shows the limits of your account.
- **Check the result before you share it.** A model can leave a fact out or place it on the wrong slide, and small models do so more often.
- Other models work too: type their name in the template. Their runs show no cost estimate.
- **Ollama** must be reachable from the server. A model on your computer works with `npm run dev`, but not with a hosted app. The server calls whatever address an admin saves, so make only trusted people admins.

## Running costs

Prices were checked on 2026-12-28 on the official pages. Each installation pays its own bills.

**Hosting and email** can stay on free plans for a small team:

| Service | Free plan | Limit to know about |
| --- | --- | --- |
| Vercel Hobby | $0 a month | Functions stop after 300 seconds. The plan is for personal projects, so read its terms before using it at work. |
| Supabase Free | $0 a month | 1 GB of files. Projects are paused after one week without activity. |
| Resend Free | $0 a month | 100 emails a day, 3,000 a month |

**Tokens** for 100 runs a month, assuming 1,000 input and 1,500 output tokens per run. This is an estimate; long answers and reasoning models use more. For comparison, one real run with `gemini-3.5-flash-lite` and a detailed update of about 1,700 characters used 585 input and 1,037 output tokens.

| Provider | Model | 100 runs |
| --- | --- | --- |
| anthropic | `claude-haiku-5-5` | $0.08 |
| anthropic | `claude-sonnet-5-6` | $1.70 |
| openai | `gpt-6-luna` | $0.08 |
| openai | `gpt-6.2-sol` | $1.70 |
| gemini | `gemini-3.5-flash-lite` | $0.40 |
| gemini | `gemini-3.1-flash-lite` | $0.25 |
| gemini | `gemini-3.8-flash` | $1.27 |
| gemini | `gemini-3.6-flash` | $1.27 |
| gemini | `gemini-helium` | $1.27 |
| gemini | `gemini-4-hydrogen` | $1.27 |
| gemini | `gemini-4-neon` | $2.55 |
| gemini | `gemini-4-carbon` | $3.40 |
| ollama, mock | Any | $0.00 |

The prices are in `src/config/llm-pricing.ts`, and a test keeps this table in step with them.

## Architecture decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| **One `LlmProvider` interface**, with one adapter per vendor ([spec](docs/specs/P3-run-a-prompt.md#providers)) | Changing provider is a setting, not a code change. ESLint blocks vendor SDKs elsewhere. | Features that only one vendor offers are not used |
| **Structured output, checked with Zod** ([spec](docs/specs/P3-run-a-prompt.md#structured-output)) | The slides need a known shape. An invalid answer is retried once with the errors, then fails clearly. | A retry costs extra tokens and time |
| **Runs execute in Next.js `after()`** ([spec](docs/specs/P3-run-a-prompt.md#job-runner)) | No queue to operate, and it works the same locally and hosted | If the server stops mid-run, the person has to submit again |
| **Keys in Supabase Vault** ([spec](docs/specs/P5a-provider-keys.md)) | Admins change keys without touching the server, and a database dump does not reveal them | The server's Supabase secret key can read them |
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
3. Set the variables from `.env.example` where the app will run.
4. Invite the first admin: `npm run admin:bootstrap -- you@example.com`, with the hosted `SUPABASE_URL` and `SUPABASE_SECRET_KEY` set in your shell. The script prints the project address it is using.
5. Start the app:
   - **Vercel:** import the repository and deploy.
   - **Your own server:** `npm ci`, `npm run build`, then `npm start`. Put it behind HTTPS: browsers do not keep the session cookie on a plain HTTP address.
6. Sign in as the admin and add your keys under **Settings > Integrations**. Set a spending limit in the console of each AI provider: the app limits runs, not money.
7. Confirm that sign-up is closed. This request must fail with `signup_disabled`:

   ```bash
   curl -X POST "$SUPABASE_URL/auth/v1/signup" -H "apikey: $SUPABASE_PUBLISHABLE_KEY" \
     -H "Content-Type: application/json" -d '{"email":"stranger@example.com","password":"not-a-real-account"}'
   ```

**Without your own domain**, Resend only delivers to the address of your Resend account. Use that address for the first admin, and create other users with a password in the Supabase dashboard instead of inviting them.

## Security

To report a problem in private, see [SECURITY.md](SECURITY.md). Changes to `main` need a pull request with passing CI, and GitHub scans the code, the dependencies and new commits for known problems and leaked keys.

## License

[MIT](LICENSE). The Figtree, Inter, Lora and Outfit fonts have their own license, the SIL Open Font License, included in [assets/fonts](assets/fonts).
