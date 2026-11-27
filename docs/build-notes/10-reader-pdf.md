# 10 - Reader and PDF viewer (slice reader-pdf)

The reader route (`R/features/reader/`), PDF.js viewer, selection toolbar and highlight persistence.

## What exists
- **Tabs** (`tabs.ts`): module store of open paper ids; the active tab is `selection.paperId`, so `openPaper(id); navigate('reader')` opens or focuses a tab. Commands: show in graph (Ctrl+Shift+G), close tab (Ctrl+W), next/previous tab (Ctrl+PageDown/PageUp). Esc clears a text selection, else returns to the graph.
- **Paper body** (`index.tsx`): PDF if `reader.pdf(id)` finds `attachments/<id>.pdf`; else the paper's `url` or `https://doi.org/<doi>` rendered through `<Slot name="reader.webview">`; else an empty state. `<Slot name="reader.panel">` renders in the shell side panel.
- **Viewer** (`pdf/`): `layout.ts` (pure page layout and visible range, tested), `PdfPage.tsx` (canvas + pdf.js `TextLayer` + highlight layer), `find.ts` (pure matcher, tested), `PdfViewer.tsx` (virtualised pages: only pages within 1500px of the view are mounted, zoom, page box, Find, keys). Keys: j/k and Up/Down scroll, Left/Right and PageUp/PageDown change page, Ctrl+F find (Enter/Shift+Enter step, Esc closes), Ctrl+= / Ctrl+- / Ctrl+0 zoom. All also in the command registry.
- **Position** (`position.ts`): page, fraction and zoom per paper in `localStorage`; first open fits the page width.
- **Selection toolbar** (`selection/`): appears under a selection; keys N / E / R / C. Note (optional comment), Evidence for... (filterable list of dimension values and of claims x supports/opposes/qualifies), Link to RQ (relevance `high`, editable elsewhere), New claim (prefilled with the quote). Each saves a highlight (colour by meaning in `meaning.ts`) and the quote + page + `highlightId` on the edge. One action = one undo (`compound` in `actions.ts` steps main's history N times). Clicking a highlight shows its note and "Remove highlight".
- **Highlights**: `core/src/highlights/` (`createHighlights(files, history)`, undoable, tested) writes `highlights/<citekey>.json`; rects are fractions of the page so zoom does not matter. Main: `features/highlights` (list/add/remove), `features/reader` (`pdf`). API: `reader.pdf(paperId)`; `highlights.list/add/remove` (the old stub `reader.open` was removed, unused).

## Decisions
- Dependency: `pdfjs-dist` (apps/desktop) only; rendering/text-layer from scratch is not realistic. Its worker is bundled as a Vite `?url` asset; verified in Electron under the production CSP from `file://`. `pdf_viewer.css` is imported for the text layer (about 240 kB of CSS; trim later if it matters).
- Custom virtualiser instead of pdf.js `PDFViewer`: far less code, and highlight/selection geometry stays in our hands.
- Highlight files are not vault entities, so main announces a change by sending a synthetic `{kind:'paper', op:'upsert'}` on the existing change channel; `useRevision()` consumers (reader, reader-panel) re-read.
- Highlight `note?: string` added to core's `Highlight` type (additive); `nodeFs.ts` split into `nodeFiles` (no watcher) + `nodeFs` so highlights do not open a second file watcher.
- Core's `index.ts` got one line (`export * from './highlights'`).

## Known gaps
- Find matches inside single text items only (a phrase split across items is missed); no whole-word or case options.
- A selection that spans pages is saved on its first page only. No figure/region snapshots, no highlight recolouring or editing a note after saving.
- No pdf.js CMaps/standard-font data are bundled, so some CJK or non-embedded-font PDFs may render poorly. JPX images need pdf.js wasm, not bundled either.
- Whole-app run (open vault, real attachment, real project data) was not exercised by hand; only unit tests, typecheck, build and a pdf.js worker check under the app CSP.
- The PDF is read fully into the renderer (IPC copy); fine for papers, not for books.
