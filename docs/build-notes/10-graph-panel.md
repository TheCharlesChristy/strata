# 10 - Graph side panel

Renderer feature `apps/desktop/src/renderer/features/graph-panel/`; no main/shared/core changes, no new dependencies.

## What it does
`index.ts` registers one panel per node kind in the panel registry (rendered by `NodePanelHost` in the 380px side panel):
- **paper** (`PaperPanel`): status segmented control, Open paper (`openPaper` + `navigate('reader')`), research questions with relevance and an unlink button, connections grouped by dimension (with evidence quotes), claims citing it, notes preview. Ghost papers show a short purple "suggested" notice only.
- **rq** (`RqPanel`): paper count, status split, mix of the colour-by/first choice dimension, thin-coverage callout (orange), paper list, claims answering it.
- **value** / **dimension** (`ValuePanel.tsx`): codebook definition + papers with the value; dimension hub lists its values with counts.
- **claim**: status badge (consensus / contested / single source), RQs answered, supporting / opposing / qualifying evidence with quotes and pages.
- **concept**: note body (sticky-note style), outgoing links, backlinks.
- **project**: papers read of total, status split, per-RQ coverage (thin flagged), uncoded papers.
Every row is a button that calls `selectNodes([id])`, so panels navigate the graph.

## Key files
- `summaries.ts` (+ test): pure helpers over `GraphData` (`links`, `statusCounts`, `valueMix`, `mixDimension`, `uncodedPapers`, `entityId`). All derived numbers come from the graph already in the store, so no extra fetching.
- `fetched.ts`: `useFetched(load, key)` re-loads on vault revision; used only for data the graph lacks (paper notes/authors, concept body).
- `edit.ts`: `edit(label, call)` = `mutate` (undoable core command via main history) + toast with Undo + error toast.
- `parts.tsx`: Header, Section, NodeItem, PaperList, Quote, SplitBar. `graph-panel.css`: `gp-*` classes.
- `index.ts` also registers commands `paper.mark-to-read|reading|read` (no shortcuts, palette only) acting on the selected paper: keyboard path for the status control.

## Decisions
- Edits available: set status, unlink RQ (`papers.setStatus`, `papers.unlinkRq`). Concept notes and claim text are read-only here: core has no edit command for them yet (`addConcept` only; `editClaim` exists but editing belongs with the claims slice).
- Quotes come from edge `evidence` in the graph, avoiding a claims fetch.
- Warning text uses `#A83A0A` rather than `#D9480F` on the warn background to reach 4.5:1.
- Counts ignore ghost and inbox papers (`isLibraryPaper`), matching "in the project".
- A value panel's counts come from `value` edges; excluded papers are shown in lists but not in status splits.

## Known gaps
- Wikilinks in the concept body are shown raw, not as clickable links.
- No component tests (vitest runs in node, no DOM); logic is covered through `summaries.test.ts`.
- Status control has no arrow-key roving; Tab + Enter/Space and the palette commands work.
- Relevance of an RQ link cannot be changed from the panel yet (`linkRq` can; UI not built).
