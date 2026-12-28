# Prompt Runner

An invite-only web app that runs curated LLM prompts and delivers the result as text and a PowerPoint deck.

> **Status:** in development. Invite-only access and template admin are done. Prompt runs and deck delivery come next.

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
- Emails are not really sent. Read them at <http://localhost:54424>.
- The app and Supabase use non-default ports, so they can run beside other local projects.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app |
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm test` | Unit tests; no Docker needed |
| `npm run test:integration` | Builds the app and tests it against local Supabase |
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

Specs are in [docs/specs](docs/specs).

## Deployment checklist

1. Create a Supabase project and apply the schema: `npx supabase link`, then `npx supabase db push`. **Never apply `supabase/seed.sql`**: its passwords are public.
2. In the Supabase Auth settings:
   - Turn off new sign-ups, but keep the email provider on.
   - Set the site URL to the app's address.
   - Set the minimum password length to 10 and the email link expiry to 86400 seconds.
   - Configure Resend as the SMTP server.
   - Copy the invite and recovery templates from `supabase/templates/`.
3. Set the variables from `.env.example` in the hosting provider.
4. Invite the first admin: `npm run admin:bootstrap -- you@example.com`, with the hosted `SUPABASE_URL` and `SUPABASE_SECRET_KEY` set in your shell. The script prints the project address it is using.
5. Confirm that sign-up is closed. This request must fail with `signup_disabled`:

   ```bash
   curl -X POST "$SUPABASE_URL/auth/v1/signup" -H "apikey: $SUPABASE_PUBLISHABLE_KEY" \
     -H "Content-Type: application/json" -d '{"email":"stranger@example.com","password":"not-a-real-account"}'
   ```

**Without your own domain**, Resend only delivers to the address of your Resend account. Use that address for the first admin, and create demo users with a password in the Supabase dashboard instead of inviting them.

## License

[MIT](LICENSE)
