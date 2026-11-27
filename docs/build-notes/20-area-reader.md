# 20 - Reader area (merge of reader-pdf, reader-web, reader-panel)

Branch `area/reader`. The three slices merged with `git merge --no-ff` and no textual conflicts.
`pnpm install`, `typecheck`, `lint`, `test` and `build` all pass.

## How the pieces fit

- **Host**: `renderer/features/reader/index.tsx` (route, tabs, PDF viewer). It resolves a paper's body:
  attached PDF (`reader.pdf`), else URL/DOI via the `reader.webview` slot, else an empty state.
  The side panel renders the `reader.panel` slot (reader-panel's `ReaderPanel`) through `SidePanel`.
- **Web pane** (`features/reader-web`): contributes `reader.webview`. Native `WebContentsView` in main.
- **Panel** (`features/reader-panel`): contributes `reader.panel`; uses `LocalGraph` from `@strata/ui`.

## Wiring added in the merge

- **Save PDF then read it**: the `reader.webview` slot now takes `onSaved`. After "Save PDF to library"
  succeeds, the host re-resolves the paper body and the PDF viewer replaces the web pane.
- **Single definition of the attachment layout**: `main/attachments.ts` (`attachmentRel`, `attachmentFile`)
  is used by both `reader.pdf` (read) and `storePdf` (write), including the paper id validation that
  was previously duplicated in two different forms.
- **Native view vs overlays**: the web pane hides the native view while any `[role="dialog"]` is in the
  DOM (command palette, dialogs) and shows it again afterwards, using its existing 250 ms poll.
  Toasts still sit under the native view.

## Known gaps (carried over, still true)

- The whole area has not been driven by hand in a live Electron window (no display here): native view,
  downloads, bounds sync, PDF worker with a real attachment are verified by unit tests, typecheck, lint
  and build only.
- Reader PDF: find matches within single text items; selections spanning pages save on the first page;
  no CMaps/standard fonts bundled; highlights cannot be edited after saving (view/remove only);
  pdf.js loads eagerly in the renderer bundle (index chunk is about 1.2 MB, worker 1.3 MB).
- Reader web: the address is display-only; app shortcuts do not fire while focus is inside the page;
  state is polled every 250 ms; the PDF is linked to its paper only by file name.
- Reader panel: no rendered Markdown preview; static ring layout for the local graph (24 neighbours max);
  palette dot colours may differ from the graph's if it maps categorical colours differently.
