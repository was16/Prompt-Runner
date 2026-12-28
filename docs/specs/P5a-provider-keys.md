# P5a — Keys in the app

**Status:** approved and implemented
**Depends on:** [P3 — Run a prompt](P3-run-a-prompt.md), [P4 — Deliverables](P4-deliverables.md)

## 1. Context

The AI provider keys, the Ollama address and the Resend key are environment variables today, so changing one means editing the server and restarting it. People will host their own copy of the app, each with their own keys and bills. An admin should therefore set the keys in the app, and the app should store them encrypted.

**Out of scope:** keys per user, several keys per provider, spending limits, and the hosted demo.

**Size of the change:** small. Adapters, runs and templates stay as they are; only the source of the settings changes.

## 2. How it works

### Admin page

**Integrations** (`/admin/integrations`), linked in the header for admins:

| Integration | Settings |
| --- | --- |
| Anthropic, OpenAI, Gemini | API key |
| Ollama | Server address |
| Resend | API key and sender address |

Each one can be saved, replaced, tested and removed.

- **A saved key is never shown again.** The page shows its last four characters, who saved it and when. The Ollama address is not a secret and is shown in full.
- **Test** makes one small real call:
  - AI providers answer a one-word question with a model chosen from the price table, or typed for Ollama. This can cost a fraction of a cent.
  - Resend sends a short email to the admin who pressed the button.
- **Changes apply to the next run**, without a restart.
- The template form marks providers that are not set up. Saving is still allowed.

### Storage

Keys go to **Supabase Vault**, which encrypts them in the database. The encryption key is kept outside the database, so a database dump alone does not reveal them. An `integrations` table keeps only what the page shows and a reference to the secret.

| Who | Can do |
| --- | --- |
| Browser, signed in or not | Nothing: no access to the table or the functions |
| The app's server | Save, remove and read, through three database functions granted only to `service_role` |

**What this does not protect against:** whoever holds `SUPABASE_SECRET_KEY` can read the keys. That variable stays in the server's environment and matters more than before.

### Environment variables

`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `OLLAMA_BASE_URL`, `RESEND_API_KEY` and `EMAIL_FROM` are removed. With one source, nobody has to guess which key is in use. `npm run llm:check` is removed too, because the **Test** button does the same job.

### The Ollama address

The server calls whatever address the admin saves. It must be `http` or `https`, without a user name or password, and redirects are refused. Private addresses are allowed, because Ollama normally runs on one. Admins are therefore trusted with requests inside the server's network, and the README says so.

## 3. Data model

One migration:

- **`integrations`**: `id` (primary key: `anthropic`, `openai`, `gemini`, `ollama` or `resend`), `secret_id`, `hint`, `sender` (Resend only), `updated_by`, `updated_at`. No access for browser roles.
- **`save_integration`**, **`remove_integration`** and **`read_integration`**: change the row and the Vault secret in one transaction.

The server passes keys as parameters, never inside SQL text, so they stay out of the database's logs and statistics.

## 4. Tasks

1. Write the migration and the three functions.
2. Build `src/server/integrations/`: save, remove, test, list, and read for a run.
3. Read the settings when a run needs them. Remove the environment variables and `llm:check`.
4. Build the admin page and mark missing providers in the template form.
5. Move the integration tests to the new settings.
6. Write the tests; update the README and P0.

## 5. Acceptance criteria

1. An admin saves a key, and the next run uses it without a restart.
2. After saving, the key does not appear in any page, response, log or readable table. Only its last four characters do.
3. Non-admins get a 404 for the page, and their requests are refused. Browser roles cannot call the functions or read the table.
4. The database stores the key encrypted.
5. Replacing or removing a key leaves no old secret in Vault.
6. A run whose provider is not set up fails with the existing message. Without Resend, runs finish and the page says email is turned off.
7. **Test** reports success, a wrong key and an unreachable server differently, without provider details.
8. An invalid Ollama address or sender is refused, and redirects are not followed.
9. The app still runs with no keys at all, through `mock`.

## 6. Test plan

| Suite | Covers |
| --- | --- |
| Unit | Validation, hints, test results, no key in logs |
| Integration | Criteria 1–8 through the real pages and database, with the fake Ollama and Resend servers |
| Manual | Visual check, and a search for a saved key in the database's logs and statistics. With a real key, the first real call to a provider. |

The integration tests share the local database with development. They refuse to start when it holds a key they did not create, so they can neither overwrite a real key nor spend money with it.

## 7. Decisions

| # | Question | Decision |
| --- | --- | --- |
| 1 | Environment variables for keys | Removed; the app is the only place to set keys |
| 2 | Resend key and sender address | Move to the app in this story too |
| 3 | Test button | Included. It replaces `llm:check`. |
