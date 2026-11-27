# 20 - Area: screens (merge of setup, triage, palettes-settings, table-matrix)

Merged `slice/setup`, `slice/triage`, `slice/palettes-settings`, `slice/table-matrix` into `area/screens`
(branched from `feat/mvp`) with `--no-ff`. All four merged without conflicts; the lockfile needed no change.

## Wiring done
- Routes (setup, triage, settings) already get "Go to X" commands with Mod+N shortcuts from the shell, so
  the slices' own route-opening commands (`setup.open`, `open-triage`) were removed as duplicates. Only
  `open-table` and `open-matrix` remain, because they also switch the active lens.
- Triage, Table and Matrix empty states all call the `add-paper` command (owned by the add-paper slice),
  so no screen imports another.
- Setup writes through the new `saveSetup` command (one undo step); the coding palette and table use
  `mutate`/`history` from `renderer/lib`, so Mod+Z works the same everywhere.
- QuickPick/fuzzy in `renderer/lib` back both palettes; the table/matrix data hooks reload on vault revision.

## Checks
`pnpm install`, `typecheck`, `test` (core and desktop) and `build` pass.

## Known gaps (carried from the slice notes)
- Nothing here was run in a live Electron window; the Table/Matrix lenses mount only once graph-canvas
  renders lens components (that area's job).
- Suggestions are lexical overlap only; only the first 9 RQs are keyboard-linkable in triage.
- Coding palette handles choice dimensions only; `citationStyle` has no consumer yet.
- Setup: no drag reorder; project description/deadline/criteria not editable.
- Table: no column show/hide or multi-sort; Matrix not exportable.
