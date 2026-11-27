# 40 fix core-main

Fixes for the review findings in core and main. All 12 were confirmed and fixed; items 1-11 landed in the earlier WIP commits, item 12 in the final commit.

## What changed
1. Undo/redo: history entries now carry field-level inverses applied to a freshly read entity (commands/context.ts, import apply, saveSetup), so later autosaves and enrichment survive undo.
2. nodeFs writes use a unique temp name; Vault.write/remove and read-modify-write commands are serialised per path.
3. Index queue chains on both outcomes and idle() never rejects, so a failed recovery cannot wedge later updates or close().
4. openSession awaits the old session's close; a failed open closes the vault watcher.
5. Dropped/fetched PDFs go through attachmentFile with temp+rename, never replace an existing PDF without confirmation, and undo removes or restores them.
6. Highlight undo/redo announces changes; corrupt highlight files are not overwritten; paperId validated.
7. Enrichment applies only to the session captured before the request.
8. One shared `assertSafeId` in core, used by vault and highlight paths; nodeFs.abs() rejects paths escaping the root.
9. IPC `expose()` rejects calls from non-app frames; vault.create/open only accept folders from the native picker or the recent list.
10. Reader downloads: only the reader view's downloads are captured, cleared on main-frame navigation, temp dirs deleted.
11. Reader session: permission-check and device handlers deny all; `will-frame-navigate` guard added.
12. Data (S-2/S-5): `vault.backup()` (zip), `vault.exportProject(id, 'json'|'csv')`, `vault.repair()` (rebuild index, list sync-conflict copies). Settings has a Data section; commands `vault.backup` and `vault.repair` exist while Settings is open.

## Key files
- packages/core/src/vault/export.ts (`exportProjectData`, pure, tested)
- apps/desktop/src/main/features/vault/{data.ts,zip.ts} (save dialogs, hand-written streaming zip using node:zlib only, no dependency)
- apps/desktop/src/renderer/features/settings/SettingsView.tsx

## Decisions
- Zip is written by ~40 lines on node:zlib (crc32, deflateRaw) instead of adding a dependency; `.strata` (rebuildable cache) is excluded.
- Conflicts are detected by file name (`sync-conflict`, `conflicted copy`) and listed, not auto-resolved: the user picks the version.

## Known gaps
- Conflict resolution is manual outside the app; there is no in-app diff/merge.
- Backup and repair commands register only while the Settings route is mounted.
- http:// pages in the reader are not flagged (finding 11 was optional there).
- No automated test for the zip writer (checked manually with `unzip -t`).
