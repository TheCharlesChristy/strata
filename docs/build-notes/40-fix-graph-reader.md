# 40 - Fix graph/reader review findings

All six findings were confirmed in the code. No new dependencies.

## What changed
1. **Two coding palettes (partly fixed).** Renamed the reader-panel component to
   `reader-panel/ChoiceButtons.tsx`, so only `features/coding-palette` exports `CodingPalette`.
   I did not merge the logic: the panel needs per-dimension *toggle* state (`selectedKeys`,
   `toggleChoice`: connect/disconnect), while `codingItems`/`applyCoding` is a multi-paper, one-undo-step
   *apply* flow with no "currently set" notion. Deriving one from the other would need
   `reader-panel` to import `coding-palette`, breaking the "features do not import each other" rule.
   Left as a known overlap.
2. **Esc in reader.** The window listener in `reader/index.tsx` now ignores defaultPrevented events and
   events from input/textarea/select/contenteditable/dialog. `QuickPick` and `AddPaperDialog` also
   `stopPropagation` on Esc.
3. **Graph loading/error.** `stores/graph.ts` has a `status` (`loading|ready|error`), `useGraphStatus`
   and `retryGraph`. Only a project switch resets to loading, so vault revisions do not flash. `GraphCanvas`
   shows "Loading graph…", an error state with Retry, and only shows the empty state once ready. A failed
   layout read falls back to a fresh layout.
4. **PaperBody.** try/catch sets a `failed` body state, shown with a Retry button.
5. **Claim/concept select from reader.** `ReaderPanel` calls `selectNodes` then the new command
   `graph.show-selection` (navigates to the graph and centres the node after 500 ms, once the canvas has
   mounted).
6. **Graph a11y/keyboard.**
   - Esc cancels a drag in progress (window listener; the release connects nothing).
   - New node action "Connect to…" (context menu / Shift+F10) opens `ui/ConnectPicker.tsx`, a QuickPick over
     valid targets from `connectionFor`; already-linked targets are labelled. Shift+Enter = opposes for claims.
   - Drag targets already linked are outlined in muted grey (`linkedTo` in `model/connect.ts`, tested).
   - Visually hidden `aria-live` region announces "Paper: label, status, N connections" on selection change.

## Known gaps
- The 500 ms delay in `graph.show-selection` is a heuristic, not tied to layout completion.
- The overlay canvas is still `aria-hidden`; the live region is the only text channel.
- Already-linked drop targets remain droppable (a claim may need a different evidence type).
- The two coding implementations still overlap (see 1).
