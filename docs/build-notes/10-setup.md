# 10 - Setup: projects, RQs, dimensions

Renderer feature `R/features/setup/` (route `setup`, rail button). Edits `strata.json` through one undoable command.

## Files
- `model.ts` - pure manifest edits (`addProject`, `addRq`, `moveRq`, `addDimension`, `addOption`, `removeOption`, ...). Each returns a `Change` `{manifest, migrations?, id?}`. Unit-tested (`model.test.ts`), no React.
- `apply.ts` - `apply(change, notice?)`: calls `papers.saveSetup` via `mutate` (renderer undo stays in step with main) and shows an Undo toast for removals/merges.
- `Field.tsx` - text field that saves on blur/Enter (one undo step per edit), Escape reverts.
- `ProjectBar.tsx` (switch via selection store `setProject`, create, rename, archive/restore), `RqEditor.tsx`, `DimensionEditor.tsx` (type, options, colour, codebook definition + include rule, colour-by, merge/remove), `Preview.tsx` (live project -> RQ -> dimension sketch), `setup.css`.
- Command palette entry `setup.open`.

## Shared change (small, additive)
- Core: `commands/setup.ts` adds `saveSetup(manifest, migrations)`: writes the manifest and migrated papers as ONE history entry (undo restores both). Registered in `commands/index.ts`; name appended to `PAPER_COMMANDS` in `shared/api/papers.ts` so it is forwarded to `window.strata.papers.saveSetup`. Test: `commands/setup.test.ts`. `OptionMigration` is not exported from core's index (not mine to edit); the renderer derives its shape locally.

## Decisions
- Option ids are stable; renaming changes only the label, so no value moves. Merge = remove option A with values moved to B (deduped for multi-choice); remove = values cleared. Both undoable.
- Changing a dimension to a non-choice type drops its options (undoable); paper values stay in the files.
- Projects are archived, never deleted. RQs and dimensions can be deleted (undo toast); paper links to a deleted RQ are left in paper files and ignored.
- No new dependencies.

## Known gaps
- Not run in the live Electron app (typecheck, lint, unit tests, build pass).
- No drag-and-drop reorder; use arrow buttons or Alt+Up/Down in an RQ or option name field.
- Project description/deadline/criteria fields are not editable here yet.
- Option "example paper" field is not exposed.
