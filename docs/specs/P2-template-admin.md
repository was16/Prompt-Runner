# P2 — Template admin

**Status:** approved and implemented
**Depends on:** [P1 — Invite-only access](P1-invite-only-access.md)

## 1. Context

Admins create and edit the prompt templates that people will run in P3. A template has a name, a banner image and a versioned prompt (system prompt, provider, model). Editing the prompt never changes the past: it adds a version, and each run will point to the exact version it used.

**Out of scope:** running a template (P3), deleting templates (they are deactivated instead), restoring an old version in one click, and testing a prompt from the admin page.

## 2. How it works

### Pages

| Page | Who | Content |
| --- | --- | --- |
| `/admin/templates` | Admin | All templates: name, provider and model, current version, active or not |
| `/admin/templates/new` | Admin | Name, system prompt, provider, model |
| `/admin/templates/[id]` | Admin | Three separate forms (prompt, details, banner) and the version history. [P7](P7-visual-identity.md#saving-a-template) joins prompt and details in one form. |
| `/` | Everyone | Active templates that have a prompt, replacing the P1 placeholder |
| `/templates/[id]` | Everyone | Name and banner; P3 adds the input box below the banner |

Non-admins get a 404 on `/admin/templates/*`. Everyone gets a 404 on `/templates/[id]` when the template is inactive or does not exist.

### What creates a version

| Change | New version? |
| --- | --- |
| System prompt, provider or model | Yes, on every save |
| Name, active, banner | No: they do not affect what the model receives |
| Prompt form saved with nothing changed | No: the page says there is nothing to save |

The history lists each version with its number, author, date, provider and model, and lets the admin read its system prompt.

### Saving a version

Creating a version takes several writes that must succeed or fail together: insert the version, then point the template at it. The Supabase client cannot group calls in a transaction, so this happens in two Postgres functions:

- `create_prompt_template(name, system_prompt, provider, model, created_by)` creates the template and version 1.
- `save_prompt_version(template_id, expected_version, system_prompt, provider, model, created_by)` locks the template row, checks the version, and adds the next one.

Only `service_role` can execute them. `src/server/templates/` calls them after `requireAdmin()`.

`expected_version` is the version the admin started editing. If someone else saved in the meantime, the save is refused and the page asks the admin to reload, so nobody overwrites a colleague's work without noticing.

### Provider and model

- **Provider** is a list: `mock`, `anthropic`, `openai`, `gemini`, `ollama`.
- **Model** is free text. A fixed list would go out of date, and Ollama can run any local model. A misspelled model fails in P3 with a readable error.
- Saving a provider with no API key configured is allowed. P3 reports it when the template runs.

### Banner

- **Types:** PNG and JPEG, up to 2 MB. The server checks the file's first bytes, not just the name or the type the browser declares.
- **WebP and SVG are refused.** P4 puts the banner on the title slide, where WebP support varies between PowerPoint versions. SVG files can contain scripts.
- **Storage:** a private `banners` bucket, created by migration so that hosted projects get it too. The bucket repeats the type and size limits.
- **Serving:** the server creates a signed URL, valid for one hour, after checking that the person may see the template.
- **Replacing:** the new file gets a new random path. The template is updated next, and the old file is deleted last. A failure halfway leaves the previous banner working.
- The banner can also be removed. Pages without a banner show no empty space.

Next.js limits server action bodies to 1 MB by default. The limit goes up to 3 MB, which leaves room for the form itself and stays below Vercel's request limit.

### Forms

- An error keeps what the admin typed. Losing a long system prompt to a validation error is not acceptable, and React resets forms after an action by default.
- Limits: name 1–80 characters, system prompt 1–20,000, model 1–100. They live in `src/config/limits.ts`.

## 3. Data model

No new tables. One migration:

1. Adds the two functions, executable only by `service_role`.
2. Revokes `update` and `delete` on `prompt_versions` from `service_role`. No application code can then change or remove a version, even by mistake. Deleting an author's account still clears `created_by`, because Postgres runs that step as the table owner.
3. Creates the `banners` bucket. It gets no access policies, so browsers cannot read or write it directly.

## 4. Tasks

1. Write the migration and regenerate the database types.
2. Add `limits.ts` and raise the server action body limit.
3. Build `src/server/templates/`: validation, create, save version, update details, list, get, history.
4. Build banner upload, replacement, removal and signed URLs.
5. Build the admin pages and add **Templates** to the header.
6. Build the template list on `/` and the `/templates/[id]` page.
7. Write the tests and update the README.

## 5. Acceptance criteria

1. An admin can create a template and edit its prompt, provider and model.
2. Each prompt save adds a version with the next number. Earlier versions stay unchanged and readable in the history.
3. Changing the name, the active flag or the banner does not add a version. Saving an unchanged prompt does not either.
4. When two admins edit the same version, the second save is refused and nothing is lost from the form.
5. A PNG or JPEG up to 2 MB is accepted. A larger file, another type, or another type renamed to `.png` is refused with a readable message.
6. The template page shows the current banner, and replacing it deletes the old file.
7. Inactive templates do not appear on `/`, and their page returns a 404.
8. A non-admin gets a 404 on the admin pages, cannot call any of the actions, and cannot read system prompts.
9. Neither the secret key nor any user can update or delete a version.
10. CI is green.

## 6. Test plan

| Suite | Covers |
| --- | --- |
| Unit | Field validation, image type detection (including a renamed file and a truncated one), order of steps when replacing a banner and what happens when one fails |
| Integration: database | Version numbering, simultaneous saves, refused `expected_version`, function permissions, versions that cannot change, closed bucket |
| Integration: pages | Criteria 1–8 through the real forms, including file upload |
| Manual | Visual check of the pages in a browser |

Versions cannot be deleted, so integration tests leave their templates behind, inactive. `npx supabase db reset` removes them.

## 7. Risks

- **Orphaned files.** If deleting an old banner fails, the file stays in Storage. Nobody can reach it and it costs almost nothing, so the error is logged and there is no cleanup job.
- **Signed URLs expire.** A page left open for more than an hour may lose its banner until it is reloaded.

## 8. Decisions

| # | Question | Decision |
| --- | --- | --- |
| 1 | Should saving an unchanged prompt create a version? The brief says "each save creates a new version". | No. Identical versions make the history harder to read. |
| 2 | Model as free text or a fixed list? | Free text. P3 can suggest the models in the price table. |
| 3 | Banner formats | PNG and JPEG only, so the same file works in the deck. |

No new runtime dependencies are needed.
