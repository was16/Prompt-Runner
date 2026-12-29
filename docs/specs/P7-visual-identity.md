# P7 — Visual identity

**Status:** implemented; screens approved on 2026-12-29
**Depends on:** [P2 — Template admin](P2-template-admin.md), [P5 — Cost and providers](P5-cost-and-providers.md), [P6 — Better slides](P6-better-slides.md)

## 1. Context

The app works, but it looks unfinished: gray default components, a crowded menu at the top and no logo in the pages. The result page shows plain text, so people must download the file to see their slides.

This story gives the app its own look in a light and a dark theme, a side menu that collapses, a Settings area, a slide preview and a choice of slide colors and fonts. The layout follows a clickable prototype that was approved on 2026-12-29.

**Out of scope:** editing slides in the app, Google Slides, free color codes, uploaded fonts, translations, and new business rules.

## 2. How it works

### Look

| | Light | Dark |
| --- | --- | --- |
| Page / side menu | `#ffffff` / `#f0f0f0` | `#0a0a0a` / `#1c1c1c` |
| Card / border | `#ffffff` / `#dfdfdf` | `#111111` / `#262626` |
| Text / secondary text | `#171717` / `#666666` | `#e5e5e5` / `#a1a1a1` |
| Main button, with `#171717` text | `#3ecf8e` | `#00dc82` |
| Green text on a tint | `#23684a` on `#e7f8f0` | `#00dc82` on `#091f16` |

- **Variables only:** colors live in `globals.css`. Pages and components never name a color directly.
- **Fonts:** files come from the `@fontsource-variable` packages and are served by the app. Nothing is requested from another site, neither in the build nor in the browser. Each person chooses in Appearance.
- **Logo:** a rising line with a dot on a green square, also used as the favicon. Icons are inline SVG lines, with no icon package.

### Side menu

- **Open:** logo, New run, History, Templates and Settings, then the four latest runs, the email and Sign out.
- **Collapsed:** icons only, each with an accessible name and a tooltip.
- **On phones:** a drawer opened from a small top bar. It closes with Escape, a click outside or navigation, and it keeps keyboard focus inside while open.
- The choice is kept in a cookie, so the server renders the right width at once.
- Members do not see Templates. Hiding a link is not protection: every page still checks access itself, as today.

### Settings

- Opening Settings collapses the main menu to icons and shows a second panel. Leaving restores the menu. On phones the panel becomes tabs.
- Admins get Integrations, Users, Usage and Appearance. Members get only Appearance.
- Appearance has two choices, both kept in cookies, per browser, and applied without a visible jump:
  - **Theme:** Light, Dark or Same as device, which is the default.
  - **Font:** Outfit with Inter (default), Figtree, Lora with Inter, or the device's own font. The browser downloads only the chosen one.
- Existing addresses under `/admin/` stay the same. The only new page is `/settings/appearance`.

### Pages

| Page | Change |
| --- | --- |
| New run (`/`) | Template buttons, the instructions box, then the banner of the chosen template. Switching templates keeps the typed text. The slide color and font start with those of the template and can be changed for the run. The notice about external providers stays and follows the chosen template. `/templates/[id]` opens the same page with that template chosen. |
| Result | Deck title, Download PowerPoint, a large slide, thumbnails and speaker notes. Email status, the result as text and the instructions stay below. |
| History | Shows the deck title when there is one, then the template, date and status. |
| Templates | A list with small banners. |
| Edit template | One compact form with the prompt, provider, model, name, description, slide color, slide font and active state, and a single **Save changes** button. The banner and the version history are on the same page. |
| Integrations | Two columns of cards, with status and actions. The detail page keeps its fields and model table. |
| Users, Usage | Same content in the new style. |
| Sign-in, invitation, password, error and not-found pages | Same content, with the logo and the new style. |

Templates without a banner show a neutral drawing made for the app.

### Slide preview

- The server reads `runs.output_json`, checks it with the deck schema and picks each layout with the same function that builds the file. The page then draws the slides in HTML.
- It is a close view of the file, not a copy: line breaks can differ. The page says so.
- Runs from before P6 have another shape. They show their text, as today, without a preview.
- Thumbnails are buttons that work with the keyboard, and the current slide is announced.

### Saving a template

- Details and prompt are saved together or not at all.
- A new version is created only when the prompt, provider or model changes. Changing the name, description, slide color, slide font or active state does not create one.
- If someone else saved a new version in the meantime, nothing is saved and the typed values stay on the screen.
- The banner is still uploaded on its own, because its file is checked and stored separately.

### Slide colors

- The app offers a fixed set: Graphite, Blue, Green, Teal, Violet, Red and Orange. Each has a strong, a light and a dark shade for the accents and the cover.
- An admin sets the color of a template. The person who runs it can pick another one for that run.
- The color affects the PowerPoint file and the preview, not the app itself.
- New and existing templates start with Graphite, a neutral color.
- Each run stores the color it used. Runs from before this story have none, so their preview is blue, like their file.
- **Why a fixed set:** every color can be tested for readable text. A free color could make a figure or title impossible to read.
- Layouts and positions do not change.

### Slide fonts

- The app offers Outfit with Inter (default), Figtree, Lora with Inter, and Arial. Template and run choose the font the same way as the color. Runs from before this story keep Arial.
- **The font travels inside the file.** The regular and bold files of each family are embedded in the `.pptx`, so the reader does not need to install them. Arial is not embedded, because its license is not open.
- **Fallback:** a program that ignores embedded fonts uses an installed font with the same name, or replaces it with one of its own. Text sizes leave room for small differences.

| Program | What to expect | Checked |
| --- | --- | --- |
| LibreOffice 26.8 | Uses the embedded fonts | Yes, on a system without these fonts |
| Microsoft PowerPoint | Should use the embedded fonts | Not yet |
| Google Slides | Shows the right font. It offers the same families as Google Fonts. | Yes, by opening a sample on 2026-12-29 |

- **Files:** `assets/fonts/` holds the TrueType files with their Open Font License texts. The `@fontsource-variable` packages contain only web formats, which cannot be embedded.
- **Size:** embedding adds roughly 50 to 500 KB to each file, depending on the font.
- `finish-pptx.ts` adds the fonts after pptxgenjs builds the file. It also removes repeated paragraph settings that pptxgenjs writes. They made the file invalid and hid the bullet of labeled points, a defect left from P6.

## 3. Data model

One migration:

- `prompt_templates.description`: text, not null, empty by default, up to 200 characters. It is shown under the instructions box.
- `prompt_templates.deck_color`: text, not null, `graphite` by default.
- `prompt_templates.deck_font`: text, not null, `outfit-inter` by default.
- `runs.deck_color` and `runs.deck_font`: text, empty for older runs. The server accepts only values from the sets, which live in config.
- `save_template`: a function that saves the details and, when needed, a new prompt version in one transaction. It calls `save_prompt_version` for the prompt and has the same access: only the server can call it.
- `create_prompt_template` also accepts the description, the color and the font.
- The seeded template gets a description.

## 4. Tasks

1. Theme variables, font packages, logo, favicon and the restyled base components.
2. App shell: side menu, phone drawer, Settings panel, and the menu, theme and font cookies.
3. Migration, services and the single template form.
4. New run, History and the result page with the slide preview.
5. Settings pages, sign-in pages, and the empty, waiting, failed, error and not-found states.
6. Slide colors and embedded fonts in the template, the run, the file and the preview, with sample decks for review.
7. Tests, README with a new GIF and screenshots, and updates to the brief, P2 and P6.

## 5. Acceptance criteria

1. Every page works in both themes at 360 and 1440 pixels wide, with no horizontal page scroll.
2. Text has a contrast of at least 4.5:1 in both themes and in every slide color.
3. The menu width, theme and font survive a reload without a visible jump.
4. A member sees no admin links and still cannot open the admin pages.
5. The menu, drawer, template choice and thumbnails work with the keyboard alone, with a visible focus.
6. Switching templates keeps the typed text and runs the chosen template.
7. The preview shows every title, label, text and note of the deck. Older or invalid data shows the text and never an error page.
8. One save changes details and prompt together. It creates a version only when the prompt, provider or model changed, and a conflict saves nothing.
9. The app still runs with no API keys, and the only new packages are the fonts. `jszip`, already installed by pptxgenjs and used in tests, becomes a direct dependency. No page requests a font from another site.
10. A run uses the color and font of its template unless the person picks others, and the file and the preview match. An unknown value is refused.
11. The file carries its fonts and opens with them in LibreOffice on a system without them installed.
12. A person approves the PowerPoint and Google Slides result, if available, and the real screens before the pull request.

## 6. Test plan

| Suite | Covers |
| --- | --- |
| Unit | Preview data for each layout, old and invalid shapes; cookie values; contrast of the theme and of every slide color; description and color limits |
| Unit: file | The existing deck tests, in every slide color; embedded fonts and valid paragraphs |
| Integration | Criteria 4, 7, 8 and 10 through the real pages; existing form tests adapted to the single save |
| Browser check | Criteria 1, 3, 5 and 6, with screenshots of each page in both themes and sizes |
| LibreOffice | Criterion 11, by listing the fonts of a converted sample |
| Manual | Criterion 12 |

## 7. Risks

- **Large change to the screens.** Most page files change. Business rules stay where they are, and the integration tests already cover the main flows.
- **The preview can drift from the file.** Both use the same layout choice, and tests check that no content is missing, but drawing code exists twice.
- **Embedded fonts depend on the program.** The file stays readable without them, but line breaks can change.

## 8. Decisions

| # | Question | Decision |
| --- | --- | --- |
| 1 | Template description | Added, with a small migration |
| 2 | Slide colors | Not fixed by the app: set in the template and changeable for each run |
| 3 | Fonts | Bundled through font packages, with a choice for each person. No external font service. |
| 4 | Fonts in the PowerPoint file | Embedded in the file. Programs that cannot use them fall back to their own fonts. |
