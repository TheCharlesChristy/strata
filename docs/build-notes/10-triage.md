# 10 - Triage: inbox queue, triage mode, inbox pill

## What it does
- Route `triage` (rail "Inbox"): full-screen card for the first undecided paper (title, byline, abstract, the project's RQs), progress bar, project criteria (P-7) behind a "Criteria" toggle, empty states (no project / inbox clear / all caught up).
- Keys (handled by the screen, not global commands, so plain letters never leak to other routes): I include, X exclude (reason picker, keys 1-5, Esc cancels), M maybe, 1-9 toggle the Nth RQ, Right arrow defers the card to the back, Z undo. Mod+Z works too.
- Suggested RQs show as dashed purple rows with their reason ("Shares ..."); they are only applied when the user toggles them.
- Command `open-triage`; slot `graph.bottom` `inbox-pill`: pill "N to triage" (count from the graph store: paper nodes with `inbox`), click opens a tray of the first 5 titles and "Start triage". Hidden when the inbox is empty.

## Files
- `shared/api/triage.ts`: `triage.queue(projectId, keepIds) -> TriageCard[]` (the only new IPC method).
- `main/features/triage/index.ts` (queue: untriaged and unlinked papers, plus `keepIds`), `suggest.ts` (+test): word-overlap between RQ text and title/abstract, max 3, reason string.
- `renderer/features/triage/`: `index.tsx` (route, command, slot), `TriageScreen.tsx` (keys, layout), `PaperCard.tsx`, `useQueue.ts`, `decide.ts`, `InboxPill.tsx`, `triage.css`.

## Decisions
- Cards keep their position for the visit; the current card is the first without a decision. So undo (Z or Mod+Z) of a decision simply makes that card current again, with no separate local undo log. `keepIds` stops a card from vanishing once decided/linked (the graph's inbox definition is "no decision and no RQ link").
- Exclude = `setTriage(exclude, reason)` + `setStatus(excluded, reason)` registered as ONE undo step (`decide.ts`), since `mutate` only wraps one call.
- Optimistic `patch` after each mutation hides the gap before the vault change notification, preventing double decisions on fast typing.
- Suggestion logic lives in main (not core) because `packages/core/src/index.ts` is a shared file; it is pure and has no Electron imports, so it can move to core later.
- No new dependencies.

## Known gaps
- Suggestions are lexical only (no embeddings or AI). Stems are 5-letter prefixes.
- More than 9 RQs: only the first nine are keyboard-linkable/shown.
- Link relevance is always `medium`; change it in the paper panel.
- Reason list is fixed, not editable per project. "Add papers" empty-state button runs command `add-paper` (provided by import-files; no-op if absent).
- Not exercised in a running Electron window; verified by typecheck, lint, unit tests and build only.
