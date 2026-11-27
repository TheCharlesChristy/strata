# 40-fix-screens

Fixes for the seven screens-area review findings.

1. **Undo**: main is now the single history (`packages/core/src/history.ts` gained grouped steps; `apps/desktop/src/renderer/lib/history.ts` only calls undo/redo). Multi-paper coding, triage decisions and reader selection actions are each one main entry, so vault switches and partial failures cannot desync it.
2. **Citations (L-10)**: `formatReferences` in `packages/core/src/import/files/csl.ts` (small hand-written APA, Harvard and Vancouver formatters, no new dependency, since citation-js has no CSL plugin installed; BibTeX uses citation-js) is exposed as `importFiles.format(ids, style | 'bibtex')`. `renderer/lib/citations.ts` registers `paper.copy-citation` (palette, plus a "Copy citation" button in the paper panel) using the Settings style, and `project.export-bibtex` (saves `references.bib`).
3. **Criteria (F-1)**: Setup has an inclusion/exclusion criteria textarea saved with the project; triage shows it.
4. **Delete project (P-1)**: allowed only for archived projects, with a confirm dialog naming what is lost; papers stay in the library; undoable.
5. **Setup migrations**: retyping or deleting a dimension, or deleting an RQ, clears affected paper values and links in the same undoable step (`packages/core/src/commands/setup.ts`); the confirmation says how many papers use it.
6. **Excluded reason**: Table cell select and `paper.mark-*` commands go through `setPaperStatus`, which asks for a reason (`renderer/lib/ExcludeReason.tsx`, shared with triage).
7. **Matrix**: selected cell is reset/clamped when data changes and missing papers are filtered; Copy/Save via the shared `ExportControls` (also used by the table).

## Known gaps
- Citation output is plain text (no rich formatting); the style list is the three Settings offers.
- Copy citation has no reader-toolbar button, only the command and the graph panel button.
