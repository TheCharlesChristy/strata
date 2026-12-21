# UX review, December 2026

Charles said the app feels hard to use. This is a walk through every screen with a real
26-paper project (`scripts/sample-vault.mjs`), what got in the way, and what changed.

## The core path

A user should be able to do this without being told how:

1. Add papers
2. Review new ones (include or exclude)
3. Read a paper and tag it with questions and categories
4. See the map and spot the gaps

The app already supported all four. The problem was that several steps were hidden or only
half there.

## What got in the way

Ranked by how much each one hurts. ✅ means fixed in this change.

| # | Screen | Problem | Why it hurts | Status |
| - | ------ | ------- | ------------ | ------ |
| 1 | Reader | The side panel let you tag **one** category only (whichever one the map was coloured by). There was no way to link research questions while reading. | Tagging while you read is the main job. You had to leave the reader and use the table. | ✅ Panel now lists Research questions and every category, each with a one-line prompt ("Which questions does this paper help answer?", "Pick one", "Pick all that apply"). |
| 2 | Review | Include / Exclude sat below the abstract and the question list. On a laptop screen they were off the bottom. | The one thing the screen is for was hidden. | ✅ Buttons are in a bar that always stays on screen. A one-line instruction says what to do. |
| 3 | Review | Nothing said what Review is for. | New users don't know what "include" means here. | ✅ "Read the summary. Tick the questions it helps answer. Then Include it to read later, or Exclude it." |
| 4 | Papers | Empty cells showed "Add" in some columns and "-" in others. | Inconsistent, and "-" doesn't look clickable. | ✅ Every empty cell shows a faint "Add". A set pick-one cell offers "Clear" instead. |
| 5 | Papers | Category values were cut off ("Qualitative stu"). | You can't read your own data. | ✅ Pick-one cells now size to their text. |
| 6 | Papers | Click = details, double-click = read, click a cell = edit. None of this was written anywhere. | Hidden gestures. | ✅ One hint line under the search bar. |
| 7 | Papers | "Get missing PDFs" was a quiet text link. | Easy to miss. | ✅ Now a normal button. |
| 8 | Map | The Key was closed by default, so grey dots meant nothing. | The map looked like abstract art. | ✅ Key is open by default (it can still be closed). |
| 9 | Map | The orange dashed question had no explanation. It means a gap (fewer than 3 papers). | The most useful signal on the map was unexplained. | ✅ Key now says "Gap: fewer than 3 papers". |
| 10 | Map | Nothing said how to interact. | Hidden gestures again. | ✅ Key says "Click a dot to see what it is. Double-click a paper to read it. Right-click for more." |
| 11 | Top bar | Papers / Map / Project tabs gave no clue what each is for. | Guessing. | ✅ Each tab has a one-sentence tooltip. |
| 12 | Welcome | Asked for a project name with no idea what comes next. | No mental model. | ✅ A four-step "How it works" list under the form. |
| 13 | Reader | The claims hint said "select a passage" but not what to press next. | Dead end. | ✅ "Select text in the paper, then choose New claim." |

## Left for later

These are real but bigger. Not done here so this change stays easy to review.

- **Project screen.** The category editor shows a "Pick one" dropdown next to the name with no
  label. Saying "Each paper gets: one value / several values / a number / text" would be clearer.
- **Papers table width.** With five or more categories the table scrolls sideways. A "Columns"
  menu to hide some would help.
- **Map labels.** Paper dots have no labels until you hover. A setting to show short labels
  (first author + year) would help orientation.
- **Status vs decision.** "To read / Reading / Read" (status) and "Include / Exclude" (review)
  are two ideas that users may mix up. Worth a short explainer in the Review empty state.
- **Settings.** Only one visible setting (citation style); everything else is under Advanced. Fine
  for now.

## How this was checked

- Screens were captured before and after with Playwright on the sample project, at 1400×860.
- `pnpm typecheck`, `pnpm lint`, `pnpm test` and both e2e specs pass.
- New unit test: `allCodings` lists the questions first, then every choice category with options.
