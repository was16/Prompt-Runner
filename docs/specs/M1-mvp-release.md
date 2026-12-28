# M1 — README for the MVP release

**Status:** approved and implemented
**Depends on:** P1 to P4, all merged

## 1. Context

The MVP features are finished. This story completes the README that the brief's definition of done asks for.

**Change of plan:** the brief also asks for a public demo. The owner decided not to host one for now; people run the app on their own server instead. The shared demo login proposed in the first draft is therefore not built. If a demo is planned later, its account needs protection first: any signed-in person can change their password, so a visitor could lock everyone else out.

**Out of scope:** the public demo, and provider keys in the app ([P5a](P5a-provider-keys.md)).

## 2. Content

| Section | Content |
| --- | --- |
| Top | One sentence and a GIF of a run |
| Features | A short list |
| Architecture decisions | Provider layer, structured output, job runner, prompt versioning and access rules. Each has the choice, the reason and the trade-off, with a link to its spec. |
| Running costs | Hosting, email, and tokens per model for 100 runs a month, dated |
| Host it yourself | An ordered guide, for Vercel or any server with Node.js |

- **GIF:** recorded from the real app with the `mock` provider and fictional text. The recording tool is not a dependency. It was recorded again after [P6](P6-better-slides.md) and now ends with the slides of the generated file, drawn by a small viewer in the browser.
- **Token costs:** `npm run costs` prints the table from `src/config/llm-pricing.ts`. A unit test fails when the README does not match it.
- **Assumption:** 1,000 input and 1,500 output tokens per run. No provider had been called at the time, so this is not a measurement. The README now also names the tokens of one real run.

## 3. Acceptance criteria

1. The README has the GIF, features, providers, local setup, dated running costs, architecture decisions and license.
2. The token costs always match the price table.
3. The hosting guide does not depend on a demo account.
4. CI is green.
