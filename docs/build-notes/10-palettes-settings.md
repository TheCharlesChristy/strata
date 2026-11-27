# 10 - Palettes and settings

## Built
- **Shared quick-pick** (additive files in `renderer/lib/`, see Decisions): `QuickPick.tsx` (modal input + grouped listbox, Up/Down/Enter/Shift+Enter/Esc, aria-activedescendant), `quickpick.css` (moved from `palette/palette.css`), `fuzzy.ts` (`fuzzyScore`, `fuzzyFilter`, tested).
- **Command palette (Ctrl+K)**, `features/palette/`: all registered commands (alphabetical, fuzzy, shortcut shown) and, once you type, up to 8 non-ghost graph nodes ("Jump to node": `selectNodes([id])` + `navigate('graph')`).
- **Coding palette (Ctrl+.)**, `features/coding-palette/`: command `coding.open` codes the selected paper nodes (or the paper open in the reader); toast if none. `items.ts` (pure, tested) lists choice-dimension values, RQs and live claims of the project, fuzzy-filtered, plus `+ New value "<query>" in <dimension>` per choice dimension. `apply.ts` runs `setValue` / `linkRq` (relevance medium) / `linkEvidence` (supports; Shift+Enter = opposes). New values are appended to strata.json via `vault.saveManifest` first. N papers = one undo step (steps main's history N times); the toast has Undo.
- **Settings**, `features/settings/` + `shared/api/settings.ts` + `main/features/settings`: vault location (name, path, "Open another vault..."), contact email (why it is needed, validated, saved on blur/Enter), citation style (APA 7 / Harvard / Vancouver; `Settings.citationStyle`, default `apa`), Appearance (light only), "AI - coming later" (text only).

## Decisions
- Shared files touched, additive only: new `lib/QuickPick.tsx`, `lib/fuzzy.ts`, `lib/quickpick.css`. Features may not import each other, so a shared home was needed for the two palettes; no existing shared file was edited.
- No new dependencies; fuzzy matching is a 20-line subsequence scorer.
- Settings autosave (calm, no Save button); `settings.set` already merges patches, so old settings.json files gain defaults.
- Node search uses the in-memory graph (instant, no IPC); full-text search stays with the `search` namespace for other features.

## Known gaps
- Coding palette covers single/multi choice dimensions only (text/number/yes-no/quality values need an input; not in this slice).
- Nothing consumes `citationStyle` yet: a "Copy citation" action (reader/panel) should read it and format; no formatter exists.
- Creating a new option is not undone by Mod+Z (the coding is); the option stays in the codebook.
- Dark theme not implemented. Vault switching only re-opens through `vault.open` + `setVault`; no close command.
- Palettes are not exercised in a real Electron window by tests (only the pure logic is unit-tested).
