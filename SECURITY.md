# Security

## Report a problem

Please do not open a public issue. Use the [private report form](https://github.com/was16/Prompt-Runner/security/advisories/new) and include:

- what an attacker could do;
- the steps to reproduce it, on a local copy;
- the commit you tested.

This is a portfolio project maintained by one person, so there is no guaranteed response time. Fixes go to `main`, the only supported version.

## Expected behavior

These are known and do not need a report:

- **Seed accounts have a public password.** `supabase/seed.sql` is only for local development and must never be applied to a hosted project.
- **The local Supabase stack uses public default keys.** Do not expose it to the internet.
- **`SUPABASE_SECRET_KEY` bypasses the access rules** and can read the provider keys saved in the app. Keep it on the server.
- **Admins choose the Ollama address**, and the server calls it. Make only trusted people admins.

If you find one of these problems in an installation run by someone else, contact the people who run it.
