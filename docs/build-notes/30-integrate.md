# 30 - Integrate: area merge and cross-area wiring

## What was done
- Merged `area/import`, `area/graph`, `area/reader`, `area/screens` into `feat/mvp` with `--no-ff`. Real conflicts: `apps/desktop/package.json` (kept both dependency sets), `shared/api/papers.ts` (kept both `setNotes` and `saveSetup`), `pnpm-lock.yaml` (regenerated). `.claude/` is now git-ignored.
- Slice and area branches are kept.

## Duplication removed
- **One OpenAlex client.** `core/src/expand/openalex.ts` and its `fetchRelated` are gone. `NetImporter.references/citedBy(ref)` (import-net) now take `"W123"` or `"doi:10.x/y"`, and `RelatedWork` carries `authors: Author[]` and `references: string[]` so `rankRelated` (expand) works on it directly. The ghosts handler calls the shared `main/features/import-net/net.ts` (`net`, `refreshEmail`).
- **Paper status.** `renderer/lib/paperStatus.ts` is the single `STATUSES` list, `setPaperStatus` and the `paper.mark-*` commands (act on the selected paper node, else the paper open in the reader). Graph panel and reader panel use it. `lib/edit.ts` (undoable edit + Undo toast) moved out of graph-panel.
- Lens order clash fixed: graph 10, by-dimension 20, table 30, matrix 40.
- Graph fit/zoom commands are mounted with the graph route, so Ctrl+0/=/- reach the PDF viewer while the reader is open (first matching shortcut wins in the registry).

## Wiring (verified in code, not in a live window)
- `+ Add` and Ctrl+N run `add-paper`; file drop works anywhere (overlay mounted in `GlobalUi`, so also on the welcome screen).
- After an import the new papers are enriched in the background (`add-paper/followUp.ts`, OpenAlex id + citation links). New node action "Fetch open-access PDF" (context menu, paper nodes) runs `importNet.fetchPdf` and toasts the outcome.
- Inbox pill (`graph.bottom`) shows live count and opens Triage; graph double-click opens the reader; reader Ctrl+Shift+G shows the paper in the graph; Ctrl+. (`coding.open`) works on selected graph papers or the open reader paper; claims made anywhere (Ctrl+Shift+C, reader selection toolbar) go through the vault so the graph sync shows them; Table and Matrix appear in the lens bar; ghost "Add to inbox" imports via `ghosts.addToInbox`.

## Known gaps
- Nothing was driven in a live Electron window (native web view, PDF worker with a real attachment, canvas interaction, drag-drop are untested end to end). No display in the build environment.
- The reader panel keeps its own inline colour-by buttons next to the shared Ctrl+. palette (different UI, both call `papers.setValue/linkRq`).
- Claim badge colours exist twice (canvas painter and CSS badge); toasts render under the native web view.
- Enrichment writes are not undoable; undo of an import does not delete a copied PDF.
- Carried over from areas: dense-centre node overlap, lexical-only triage suggestions, references/cited-by capped at 50/25 with no paging, in-memory HTTP cache, no unit tests for `import-net` apply and the bibliography watcher.
