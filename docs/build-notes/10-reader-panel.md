# 10 - Reader panel

The reader side panel (slot `reader.panel`) and a reusable local-graph component.

## What it does
For the open paper: title/meta, reading-status control, 1-step local graph, click-to-connect palette for the colour-by dimension, the paper's claims, and a Markdown notes editor with autosave.

## Key files
- `packages/ui/src/local-graph/`
  - `neighbourhood.ts`: pure `neighbourhood(graphData, centreId, max=24)` (centre, neighbours grouped by kind, incident edges, hidden count) and `ringLayout`. Tested.
  - `LocalGraph.tsx`: `<LocalGraph graph centreId colourOf? onSelect? />`, a plain SVG star using the design's node shapes (paper circle by status, value diamond, RQ pill, claim tag, concept note, dashed ghosts/suggested, opposes edges in orange). Neighbours are keyboard-focusable buttons. Takes any core `GraphData`, so other panels can reuse it.
- `apps/desktop/src/renderer/features/reader-panel/`
  - `index.ts`: registers the slot and the commands `reader-panel.status.{to-read,reading,read}` and `reader-panel.focus-notes` (all in the command palette; act on the open paper).
  - `ReaderPanel.tsx`: composes the sections; data comes from `useGraph`, `useManifest`, `useColourBy`, and `papers.get` (re-fetched on vault revision).
  - `coding.ts`: pure `codingFor(manifest, projectId, colourBy)` resolves colour-by (a choice dimension, the default one, or `rq`) to choices with colours; `selectedKeys`. Tested.
  - `CodingPalette.tsx`, `NotesEditor.tsx`, `actions.ts` (undoable mutations via `mutate`).

## Decisions
- Claims are derived from the graph (paper -> claim edges), so no claims fetch and badges (consensus/contested/single-source) match the canvas.
- Colour-by `rq` shows the RQs as the palette (click links with relevance `medium`, click again unlinks). Single-choice dimension: selecting replaces, clicking the selected one clears. Keys 1-9 toggle the nth choice while focus is in the palette.
- Notes: textarea, saved 700 ms after typing stops, on blur and on unmount. External edits replace the text only while there are no unsaved edits. Saving is not an undo step (the textarea keeps native undo), so it cannot desync the app-wide Mod+Z with main's history.
- Choice colours: option `colour`, else `--cat-1..5` by position. If graph-canvas maps colours differently the dots can differ; unify via a shared helper if so.
- No new dependencies (ui gains a workspace dependency on `@strata/core`, types only).

## Shared change (tiny, additive)
`setNotes(paperId, notes)` added to core `commands/papers.ts` (+ test) and to `PAPER_COMMANDS` in `shared/api/papers.ts`, since notes had no write path. Writes without a history entry.

## Hosting
The panel renders its own `<aside class="rp">` and does not use `SidePanel`; the reader route decides where to put `<Slot name="reader.panel" paperId=... />` (it needs a fixed width, ~380px, and a height to scroll in).

## Known gaps
- Notes have no rendered Markdown preview (would need a parser dependency).
- Not exercised in a running Electron window (no reader host exists yet); verified by typecheck, unit tests and build.
- Local graph is a static ring layout: no zoom/drag; neighbours beyond 24 are summarised as "+N more".
- Claim rows only select the claim node; creating claims is in the claims slice.
