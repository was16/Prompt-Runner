# P4 — Deliverables

**Status:** approved and implemented
**Depends on:** [P2 — Template admin](P2-template-admin.md), [P3 — Run a prompt](P3-run-a-prompt.md)

## 1. Context

A finished run is only text on a page today. This story turns the validated output into a PowerPoint file, offers it for download, and emails the text and the file to the person who started the run. It completes the MVP features.

**Out of scope:** choosing slide themes, editing slides in the app, sending to other addresses, a resend button, and creating files for runs made before P4. Deployment, the README GIF and the running-cost table belong to the brief's definition of done and follow as a separate closing step.

## 2. How it works

### Life of a run

A run is `done` only when everything was delivered. After the model's output is validated:

1. Save the output, tokens and cost. The run is still `running`.
2. Build the `.pptx` in memory, upload it to a private bucket and save its path.
3. Send the email and record the outcome.
4. Mark the run as `done`.

| If this fails | Then |
| --- | --- |
| Building or uploading the file | The run is `failed` (`file_failed`). No email is sent. |
| Sending the email | The run is `failed` (`email_failed`). The file can still be downloaded. |
| The server stops | The run ends as `failed` (`interrupted`), as in P3 |
| Loading the banner | The deck is built without it, and the run continues |
| The run expired in the meantime | The late steps stop, and an uploaded file is deleted |

A failed run still shows whatever was already produced, next to the reason. A paid answer is therefore never lost because of a later step.

**Time:** the provider keeps its 240 seconds. The new steps have their own limits, 40 seconds in total: 5 for the banner, 15 for the upload and 20 for the email. That stays within the 300 seconds of the function.

### The deck

- **Library:** `pptxgenjs`, as the brief says. A trial deck with 13 full slides took about 50 ms to build.
- **Design:** [P6](P6-better-slides.md) later added layouts and a new cover.
- **Format:** 16:9, one built-in design, text in real text boxes so people can edit it.
- **Title slide:** the banner of the template, the deck title, the template name and the date. The banner keeps its proportions.
- **Content slides:** title, bullets, slide number, and the speaker notes in PowerPoint's notes field.
- **Text size:** chosen by the server from the amount of text. PowerPoint applies its own "shrink to fit" only after someone edits the text, so the largest allowed slide would overflow otherwise.
- **Banner version:** the one the template has when the deck is built.

**Control characters.** `pptxgenjs` copies them into the file, which makes its XML invalid. The deck schema will remove them from the model's output, so the page, the database, the file and the email all receive clean text.

### Download

The run page shows **Download PowerPoint**, a link to `/runs/[id]/deck`. That route checks access the same way as the page, then redirects to a signed URL valid for 60 seconds. Someone else's run returns a 404, except for admins. The file name comes from the deck title, reduced to safe characters.

### Email

| Transport | Used when | What it does |
| --- | --- | --- |
| `log` | `RESEND_API_KEY` is empty | Writes the run ID, subject and attachment size to the server log. Sends nothing. |
| `resend` | `RESEND_API_KEY` is set | Sends through the `resend` SDK |

- **Recipient:** always the address of the account that started the run. Nobody can type an address, so the app cannot be used to send spam.
- **Content:** plain text with the result, and the `.pptx` attached. There is no HTML, so model output cannot inject links or markup.
- **No duplicates:** each request carries an idempotency key based on the run ID. This makes the single retry after a network error, a rate limit or a server error safe.
- **Configuration:** `RESEND_API_KEY` and `EMAIL_FROM`. Setting the key without the sender is a configuration error with a clear message.

A finished run says where the email was sent, or that email is turned off on this server. With the `log` transport the run counts as `done`, because sending is off by choice.

**Limits of Resend's free plan** (checked on 2026-12-28): 100 emails per day and 3,000 per month, shared with the invitation emails. Without a verified domain, Resend delivers only to the address of the Resend account. For every other recipient the email fails, and so does the run.

## 3. Data model

One migration:

1. **`deliveries`**, one row per run:

   | Column | Notes |
   | --- | --- |
   | `run_id` | Primary key, so a run is emailed at most once |
   | `to_email` | The address at that moment |
   | `status` | `pending`, `sent`, `logged` or `failed` |
   | `error` | A short code, never the provider's message |
   | `provider_message_id` | For finding the email in Resend |
   | `created_at`, `sent_at` | |

   Row level security: people read the deliveries of their own runs, admins read all. Only the server writes.

2. **A private `decks` bucket** that accepts only `.pptx` files up to 5 MB. It has no access policies, so only the server can reach it.

`runs.pptx_path` already exists. Files are kept indefinitely in the MVP.

## 4. Dependencies

| Package | Kind | Why |
| --- | --- | --- |
| `pptxgenjs` 4.0.1 (MIT) | Runtime, named in the brief | Builds the file |
| `resend` (MIT) | Runtime | Sends the email |
| `jszip` (MIT) | Development only | Lets tests open the generated file. `pptxgenjs` already installs it. |

- **Known alert:** `pptxgenjs` installs an `image-size` version with two high-severity denial-of-service advisories. Its code does not call that package. An `overrides` entry moves it to a fixed version. In a trial, `npm audit` was then clean and the deck still built correctly.
- **SDK boundary:** ESLint allows `resend` only in `src/server/email/`.

## 5. Tasks

1. Write the migration, the limits and the environment variables.
2. Remove control characters in the deck schema.
3. Build `src/server/deck/build-pptx.ts`, including the banner's proportions and the text sizes.
4. Build the deck storage and the download route.
5. Build `src/server/email/`: the `log` and `resend` transports and the message.
6. Connect the new steps to `executeRun` and record deliveries.
7. Update the run page.
8. Make the CI job reserve the Supabase ports before it starts the stack (see Risks).
9. Write the tests; update the README and P0.

## 6. Acceptance criteria

1. With no API keys, running the seeded template produces a `.pptx` that can be downloaded from the run page.
2. The deck has one title slide plus one slide per item in the output, with the same titles, bullets and notes in the same order.
3. The title slide shows the template's banner without distortion. A template without a banner, or with an unreadable one, still produces a deck.
4. A slide with the maximum amount of text stays inside the slide.
5. Special and control characters in the output produce a valid file.
6. Only the owner and admins can download a file. The storage bucket is not reachable directly.
7. A finished run is emailed once, to its owner only, with the text and the file.
8. Without a Resend key nothing is sent, and the page does not claim otherwise.
9. If the file or the email fails, the run is `failed`, never `done`. The page says what went wrong and still shows the text, and the file if there is one.
10. Logs contain no instructions, model output, email addresses or keys.
11. CI is green without any API key.

## 7. Test plan

| Suite | Covers |
| --- | --- |
| Unit: deck | Opens the generated file and checks slide count, titles, bullets, notes, banner, special characters and text sizes |
| Unit: email | Request sent to Resend, retry with the same key, error codes, `log` transport, with a fake `fetch` |
| Unit: runs | Each failure in the table of section 2 |
| Integration | Criteria 1, 2 and 6–9 through the real pages, storage and database |
| Manual | Open a deck with a banner and a deck with maximum text in PowerPoint |

The integration tests send through the real SDK to a small fake Resend server, so they can never send an email.

## 8. Risks

- **The look of the slides.** Tests prove the file's content and structure, not its appearance. Neither PowerPoint nor LibreOffice was found in the usual folders of the development machine, so a person has to open the sample decks before the merge.
- **Resend without a real call.** As with the providers in P3, the transport counts as untested until someone sends one email with a real key.
- **Demo accounts.** Sending to invented addresses causes bounces, which harm the sender's reputation. Leave `RESEND_API_KEY` empty on a public demo; visitors can still download the file.
- **Server stop during delivery.** The run ends as interrupted, although the email may already have left. The text, and the file if it was uploaded, stay available.
- **CI ports.** The CI run on `main` after P3 failed before any test, because Docker could not open a port for the local mail server. The Supabase ports are inside the range Linux hands out for temporary connections, which is the likely cause. Reserving them removes that collision.

## 9. Decisions

| # | Question | Decision |
| --- | --- | --- |
| 1 | When to send the email | Automatically after every run |
| 2 | How to call Resend | With the `resend` SDK |
| 3 | If the file or the email fails | The run is shown as failed. What was already produced stays visible. |
