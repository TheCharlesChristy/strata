# 20 - Import area (merge of import-net and import-files)

Merged `slice/import-net` then `slice/import-files` with `--no-ff`; no textual conflicts. `pnpm install` settled the lockfile.

## Wiring done
- The add-paper DOI/link tab now calls `window.strata.importNet.resolve(input)` (`add-paper/net.ts`, `resolveRef`). A failed lookup throws with the typed error message, which the dialog shows. The guessed `lookup` contract and the "unavailable" fallback are removed.
- `PaperMeta` was defined in both core slices; it now lives only in `core/src/import/net/types.ts` and files code imports it from there (barrel exports it once).

## Flow
DOI / arXiv / OpenAlex id -> `importNet.resolve` -> `ImportRef` -> `importFiles.proposeRefs` (dedupe, RQ suggestions) -> review -> `importFiles.apply` (one undo step).
Files/PDFs/BibTeX -> `importFiles.propose` -> same review.

## Known gaps (carried over)
- Graph-canvas "+ Add" button must run command `add-paper`.
- Open-access PDF fetch (`importNet.fetchPdf`) and `enrich` are not yet called after a DOI import; the reader or add-paper could call them once the paper exists.
- PDF progress is polled (`pdfProgress`), no push events.
- net enrichment writes are not undoable; references / cited-by capped at 50 / 25; HTTP cache in memory only.
- Net contact email read from settings.json directly, not via the settings feature.
- `normaliseDoi` (files) and `parseIdentifier` (net) overlap slightly; left as is.
- arXiv ids in BibTeX eprint fields are lost by citation-js; undo of an import does not delete a copied PDF; project.bib/json are library-wide.
- `apply` and the bibliography watcher in main have no unit tests (need a live vault session).
