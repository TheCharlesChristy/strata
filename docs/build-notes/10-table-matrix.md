# 10 - Table and Matrix lenses

Two lenses registered in the lens registry (`table` order 20, `matrix` order 30) and commands `open-table` / `open-matrix` (`setActiveLens` + `navigate('graph')`). The graph route (graph-canvas) is expected to render the active lens component and the lens tabs; the lenses add top padding (72px) to clear its floating top bar.

## Layout
- `packages/core/src/views/` (pure, tested in `views.test.ts`)
  - `axes.ts`: an *axis* is `status`, `rq` or a dimension id; `axesOf` gives each axis its buckets (options; yes/no; or the distinct values in use for text/number dimensions). `paperKeys(paper, project, axis)` = bucket ids a paper falls in.
  - `table.ts`: `buildTable`, `filterRows` (text + status), `sortRows` (empty values last), `cellText`.
  - `export.ts`: `textTable` + `formatTable(markdown | latex | csv)` with escaping.
  - `matrix.ts`: `buildMatrix(input, project, rowAxis, colAxis)` -> paper ids per cell, `max`.
- `shared/api/views.ts`: one method, `views.papers(projectId)` (non-archived papers in full). Main impl in `main/features/views/`. All grouping happens in the renderer with core, so there is no per-view IPC.
- `renderer/features/table/`: `Table.tsx` (filter box, status toggles, sortable headers with `aria-sort`, row checkboxes, export Copy/Save), `Cell.tsx` (inline editors), `useTableData.ts`.
- `renderer/features/matrix/`: `Matrix.tsx` (axis selectors, heatmap, cell -> paper list, gap explanation), `useMatrixInput.ts`.

## Behaviour
- Inline edit: status select, RQ and multi-choice dropdown with checkboxes (Esc closes), single/yes-no select, text/number input (commits on blur/Enter). Every edit goes through `mutate(...)` so Mod+Z undoes it; the table reloads on the vault revision.
- Export applies to the selected rows, or to all filtered rows when none are selected. Save uses a Blob download; Copy uses the clipboard API.
- Row click selects the paper node (`selectNodes`), double-click or Enter opens it in the reader. Matrix cell paper titles open the reader too.
- Matrix: zero cells are dashed "gap" cells (warn colours); a paper with several values counts in each cell. Heat is a light accent tint with dark text, the maximum cell is full accent with white text (kept at >= 4.5:1).
- Empty states offer `add-paper` via `runCommand`.

## Decisions
- No new dependencies. Logic lives in core (not renderer) so it is unit-tested and reusable by a future export CLI.
- The tiny `usePapers` fetch is duplicated in both features because features may not import each other.
- Shared edit (additive): one line `export * from './views'` in `packages/core/src/index.ts`; `views.ts` API stub replaced with its own namespace.

## Known gaps
- No column show/hide or multi-column sort; no saved views yet (`SavedView` type exists).
- Matrix is not exportable; no keyboard arrow navigation between cells (Tab/Enter work).
- Blob download location is Electron's default; not tested in the running app (no GUI here).
- Sorting by RQ/dimension uses the display text, not option order.
