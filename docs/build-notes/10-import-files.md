# 10 - import-files: file import, dedupe, bibliography, Add paper dialog

## What it does
- **Core** (`packages/core/src/import/files/`, no Node/DOM): `parseReferences(text)` reads BibTeX, RIS or CSL-JSON via citation-js (format auto-detected; Zotero = its BibTeX/CSL-JSON export, keywords/categories become tags). `pdfMeta(bytes, name)` takes title/author from the PDF Info dictionary and a DOI from the head/tail of the file (no PDF library; file name is the fallback title). `findDuplicate` / `mergeMeta` / `planImport` (dedupe), `suggestRqs` (keyword overlap, with reason), `applyImport` (writes the batch as ONE undoable history entry), `bibliography(papers)` -> `{bib, json}`.
- **Main** (`main/features/import-files/`): `importFiles.propose(files)`, `proposeRefs(refs)`, `apply(projectId, decisions)` (contract: `shared/api/importFiles.ts`). Dropped PDFs are staged in memory between propose and apply, then written to `attachments/<citekey>.pdf`. `bibliography.ts` regenerates `project.bib` + `project.json` (CSL) at the vault root 800 ms after the last paper change, only when the text differs.
- **Renderer** (`features/add-paper/`): command `add-paper` (Ctrl+N; + Add should call `runCommand('add-paper')`), `add-paper.file`; dialog in slot `app.overlay` with tabs DOI/link, Import file, Manual (arrow keys switch tabs; Esc closes; Ctrl+Enter imports). Drag-and-drop of .pdf/.bib/.ris/.json anywhere in the window opens the review directly. Review shows each reference with Add / Merge / Skip (duplicates default to Merge and show the reason), a progress bar (counts vault `paper` change events), then the RQ suggestions with reasons and a Link button each (nothing is linked without a click). Toast offers Undo.

## Decisions
- Dedupe: same DOI / arXiv id (incl. arXiv DOIs and URLs) / OpenAlex id, else Dice bigram title similarity >= 0.92 with year within 1 and same first-author surname. Duplicates inside a batch are folded before proposing.
- Merge: the published version's metadata wins over a preprint (venue is arXiv/bioRxiv/..., type preprint, or arXiv/bioRxiv DOI); otherwise existing values win and gaps are filled. Citekey, notes, status, RQ links and codings are never touched. A paper already in another project joins this project's inbox.
- Tags: matched (id or label, case-insensitive) to an option of a multi-choice dimension of the project; unmatched ones are kept as an "Imported tags:" line in the notes (no data loss, no manifest edits).
- Whole import = one history entry, so one Ctrl+Z undoes it. Undo does not delete a copied PDF.
- `project.bib`/`project.json` are library-wide (every paper not archived in all its projects), not per project.
- Bulk work runs in main on async I/O, the renderer only awaits one IPC call and shows progress; citation-js is loaded lazily (it registers plugins on import).

## Dependencies (core)
`@citation-js/core`, `@citation-js/plugin-bibtex`, `@citation-js/plugin-ris` (required by the spec; hand-rolling BibTeX/RIS parsers would be larger and buggier).

## Shared edits (tiny, additive)
- `main/features/vault/session.ts`: `onSessionOpen(listener)` so a feature can attach to each opened vault (used for the bibliography watcher).
- `core/src/model/citekey.ts`: `STOPWORDS` exported (reused by RQ suggestions).

## Integration needed / known gaps
- **DOI/link tab depends on import-net**: it calls `window.strata.importNet.lookup(doiOrUrl): Promise<PaperMeta>` (see `add-paper/net.ts`, the only coupling). If import-net names it differently, change that one file; until it exists the tab says lookups are unavailable.
- graph-canvas's + Add button must run command `add-paper`; triage/inbox is where new `to-read` papers show up.
- arXiv ids in `eprint` BibTeX fields are lost by citation-js's CSL mapping (only URL/DOI forms are detected). Zotero collections only arrive if the export puts them in keywords.
- PDF metadata is best effort (compressed/XMP-less PDFs fall back to the file name); the review list does not edit titles, use Manual or fix the paper afterwards. No automatic DOI enrichment of PDFs yet.
- Main-side `apply` and the bibliography watcher are not unit-tested (they need a live session); the core logic they call is.
