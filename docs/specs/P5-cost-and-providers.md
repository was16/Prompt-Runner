# P5 — Cost and providers

**Status:** approved and implemented
**Depends on:** [P3 — Run a prompt](P3-run-a-prompt.md), [P5a — Keys in the app](P5a-provider-keys.md)

## 1. Context

Every run already stores its tokens and estimated cost, but nobody can see them. This story gives admins a page that answers three questions: how much was spent this month, on which templates, and in which runs.

The brief also asks that switching a template's provider takes effect on the next run. That already works, because each run uses the version that is current when it is submitted. This story proves it with a test and makes the effect visible in the costs.

**Out of scope:** budgets, alerts, spending limits, charts, CSV export, real invoices from providers, and costs for non-admins.

## 2. How it works

### The page

**Usage** (`/admin/usage`), linked in the header for admins. Everything on it refers to one month, chosen with **Previous** and **Next** links (`?month=2026-12`). It opens on the current month.

| Section | Content |
| --- | --- |
| Totals | Runs, failed runs, tokens in, tokens out, estimated cost |
| By template | One row per template and model: runs, tokens, cost. Highest cost first. |
| Runs | Date, person, template, model, status, tokens, cost. Newest first, 50 per page, each linking to the run. |
| By month | The 12 months up to the chosen one: runs, tokens, cost. Each month links to its details. |

- **Template and model together.** After a provider switch, the old and the new model appear as separate rows, so their costs can be compared.
- **Names:** a renamed template appears under its current name in the totals. The list of runs keeps the name each run had.
- **Months are in UTC**, like every date in the app. The page says so.
- **Privacy:** the list does not show anyone's instructions. Admins can still open a run, as P1 decided.

### Honest numbers

A total must not hide what is unknown:

| Situation | Shown as |
| --- | --- |
| Free provider (`mock`, `ollama`) | $0.00 |
| Tokens known, but the model is not in the price table | Tokens, and "Unknown" as cost |
| The provider was not set up, so nothing was called | $0.00 |
| The provider failed without reporting tokens | "Not reported" |
| Run in progress | "In progress" |

When a total leaves out runs with an unknown cost, the page says how many. Costs below one cent keep enough decimals to be useful, for example $0.0008.

The page also explains that costs are estimates at the prices valid when each run finished, and that the provider's invoice is what counts. Changing the price table later does not change past runs.

### Where the totals are calculated

In Postgres, by functions that only the server can call. Adding the rows up in the app would be wrong: the API returns at most 1,000 rows per request, so larger months would silently show too little.

## 3. Data model

One migration, no new tables:

1. An index on `runs (created_at)`.
2. **`usage_by_template(p_from, p_to)`**: one row per template and model, with runs, failed runs, tokens, cost, and the number of runs with an unknown cost. The page's totals are the sum of these rows.
3. **`usage_by_month(p_from, p_to)`**: the same figures per month.

Both are granted only to `service_role`, after the server has checked that the caller is an admin.

## 4. Tasks

1. Write the migration and regenerate the types.
2. Build `src/server/usage/usage-service.ts`: the month, its totals, its runs and the history.
3. Add a function that formats costs and tokens.
4. Build the page and the header link.
5. Add the test for switching a template's provider.
6. Write the tests; update the README, P0 and this spec.

## 5. Acceptance criteria

1. An admin sees runs, tokens and estimated cost per run, per template and per month.
2. The totals are correct for a month with more than 1,000 runs.
3. Runs with an unknown cost never count as free. The page says how many there are.
4. A run at the first or last instant of a month counts in the right month, in UTC.
5. After an admin switches a template's provider, the next run uses the new one. A run submitted before the switch keeps the old one. The page shows both models separately.
6. An invalid or future month in the address opens the current month. A month without runs says so.
7. Non-admins get a 404, and browser roles cannot call the functions.
8. The page fits a phone screen; wide tables scroll on their own.

## 6. Test plan

| Suite | Covers |
| --- | --- |
| Unit | Month parsing and limits, cost and token formats |
| Integration | Criteria 1–7 through the real page and database |
| Manual | Visual check on desktop and phone |

The integration tests create their runs in a month far in the past, so the runs of other tests and of local development do not change the expected totals.

## 7. Risks

- **Estimates can differ from the invoice.** Discounts, free tiers and price changes are not tracked. The price table has to be updated by hand, and its date is in the README.
- **Deleted accounts.** Deleting a person in the Supabase dashboard also deletes their runs, and with them their part of past costs. The app itself has no button to delete people.
- **Speed.** Totals are calculated on every visit. With the index this is fine for a small team. Stored monthly totals could come later if needed.

## 8. Decisions

| # | Question | Decision |
| --- | --- | --- |
| 1 | Page layout | One page per month, with tables and no charts. The tables answer the three questions without a new dependency. |
| 2 | Cost by model | Show template and model together, to compare costs after a switch |
| 3 | Instructions in the list of runs | Leave them out. An admin has to open a run to read them. |
