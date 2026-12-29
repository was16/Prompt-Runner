# P6 — Better slides

**Status:** approved and implemented. The look was approved (criterion 9). Criterion 8 was met except for one fact; see Risks.
**Depends on:** [P3 — Run a prompt](P3-run-a-prompt.md), [P4 — Deliverables](P4-deliverables.md)

## 1. Context

The deck is what people take away from a run, and today it looks like a draft. Two real runs with `gemini-3.5-flash-lite` showed two separate problems:

| Problem | What was seen | Cause |
| --- | --- | --- |
| **Plain look** | Every slide is a title and bullets on white. A five-sentence input gave five slides with one or two bullets each. | There is only one layout, and the prompt asks for five slides |
| **Lost facts** | A detailed input mentioned work in progress (60% and 45% done, five days late) and an impact and a response for each risk. None of it reached the slides. | The output shape only has flat bullets, and the prompt asks for bullets under fifteen words |

This story gives slides a few layouts, a stronger design and room for paired facts such as "risk and response".

**Out of scope:** charts, icons, generated images, colors or themes per template, editing slides in the app, and rebuilding the decks of past runs.

## 2. How it works

### Layouts

The model chooses one layout per slide:

| Layout | For | Looks like |
| --- | --- | --- |
| `bullets` | General points | A list, with an optional bold lead-in for each point |
| `numbers` | 1 to 4 key figures | Large figures side by side, each with a caption |
| `cards` | 2 to 6 items with a name and a detail, such as risks or options | A grid of boxes with a heading and text |
| `timeline` | 2 to 6 dated steps | Dates along a line, with the step below each |

### Structured output

All layouts share one shape:

```ts
{
  title: string,
  slides: [{
    title: string,
    layout: "bullets" | "numbers" | "cards" | "timeline",
    items: [{ label: string, text: string }],
    notes: string,
  }],
}
```

| Field | Limit |
| --- | --- |
| `items` | 1–6 per slide; replaces `bullets` |
| `label` | The figure, the date or the heading. May be empty. The model is told 40 characters, and up to 60 are accepted, because a retry costs more than a long label. |
| `text` | 1–200 characters |
| Other fields | As in P3 |

- **Why one shape:** a different shape per layout needs schema features that our providers do not all support in the same way. A flat shape also lets any slide be shown as bullets.
- **Fallback:** if the items do not suit the chosen layout, the server draws the slide as `bullets`. Examples are a date missing in a timeline or a figure too long for `numbers`. A poor choice of layout never fails a run or costs a retry.
- **Guidance for the model** goes into the field descriptions, so it works with every template: when to use each layout, keep every figure, date, owner and consequence, and merge thin topics instead of making a slide with a single point.

### Design

- **Cover:** the banner spans the full width at the top, in its own proportions, over a dark background that fills any space left. Without a banner, the dark area holds a simple accent shape. The title follows below, then the template name and the date without the time.
- **Content slides:** a light background, a title with an accent line, white boxes for cards and figures, and a footer with the deck title and slide number.
- **Few items:** text starts larger and boxes grow, so a short slide does not look empty.
- **Editable:** everything stays real text and native shapes, with real title placeholders.
- **Readable:** text and background keep a contrast of at least 4.5:1. Body text stays at 12 points or more. Only very long texts in wide scripts, such as Chinese, go down to 9.

### Text, email and templates

- The run page and the email keep their plain text. A label is written before its text, as in `- 8 January: Finish the integration`.
- The `mock` provider uses all four layouts, so the design can be seen without a key.
- The seeded template gets a better prompt. It no longer asks for exactly five slides or moves details into the notes.

## 3. Data model

No migration. `runs.output_json` stores the new shape. Past runs keep the old one, which nothing reads: their text and file are already stored.

## 4. Tasks

1. Change the deck schema, its descriptions and `deckToText`.
2. Split the deck builder: cover, one function per layout, and the choice of fallback.
3. Update the `mock` provider and the seeded prompt.
4. Write the tests; update the README, P0, P3 and P4.
5. Build sample decks for a visual review: each layout with little and with maximum text, with and without a banner.
6. Record a new GIF for the README. Done in the closing step of the project.

## 5. Acceptance criteria

1. With no API keys, the seeded template produces a deck that shows all four layouts.
2. Each layout keeps every label, text and note of its slide, in order.
3. Items that do not suit their layout appear as bullets, and the run still succeeds.
4. The maximum amount of text stays inside its box in every layout, at 12 points or more for Latin text.
5. Banners of any proportion are not distorted, and a deck without a banner has a complete cover.
6. Special and control characters still produce a valid file.
7. All four provider adapters send the new schema, with no keyword that a provider rejects.
8. With Gemini and the detailed input from section 1, the slides contain the work in progress, and the impact and response of each risk.
9. A person approves the look of the sample decks before the pull request.

## 6. Test plan

| Suite | Covers |
| --- | --- |
| Unit: deck | Schema limits, text version, fallback rules |
| Unit: file | Opens the generated file and checks content, order, positions inside the slide, text sizes, banner and characters |
| Unit: providers | The new schema in each adapter |
| Integration | Criterion 1 through the real pages |
| Manual | Criteria 8 and 9, in PowerPoint or Google Slides |

## 7. Risks

- **The look needs human eyes.** The development machine has no program that shows `.pptx` files, so tests can check positions and sizes but not beauty. The sample decks are for that.
- **Models can still leave facts out.** Clearer instructions make it less likely, but no schema can prove that a summary is complete. Small models are the most affected. In a real run with `gemini-3.5-flash-lite`, one delayed item appeared only in the speaker notes. The guidance was made stricter afterwards, and that change has not been checked with a real call yet.
- **More output tokens.** Labels and layouts add a little to each run. The two real runs cost less than $0.002 each, so the effect is small.

## 8. Decisions

| # | Question | Decision |
| --- | --- | --- |
| 1 | Who chooses the layout | The model, per slide, with bullets as the safe fallback |
| 2 | Which layouts | The four above. Charts would need reliable numeric data and could come later. |
| 3 | Colors | One design for all templates. The banner gives each template its identity. Changed by [P7](P7-visual-identity.md#slide-colors), which adds a color and font per template and run. |
