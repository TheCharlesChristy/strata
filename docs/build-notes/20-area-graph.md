# 20 - Graph area (merge of graph slices)

Merged `slice/graph-canvas`, `slice/graph-panel` and `slice/graph-claims-expand` into `area/graph`
with `--no-ff`. All three merged without textual conflicts; the lockfile needed no change.

## Wiring done
- `NodeAction` (registries/nodeActions.ts) gained an optional `when(node)` predicate. Expand
  actions ("Show references", "Show citing papers") and "Open in reader" now hide on ghost
  papers instead of showing and doing nothing. Canvas no longer guards ghosts inside `run`.
- `ClaimPanel` uses the shared `claim-badge` CSS contract from `features/claims`; the duplicate
  consensus style in graph-panel CSS was removed (`gp-badge` remains for the project "thin" chip).
- RQ panel Claims section has a "New claim" button that runs the `claim.new` command, which
  pre-ticks the selected RQ.

## Structure
- graph-canvas: route, top bar, sigma + overlay painting, layout worker, lenses.
- graph-panel: node panels registered through `registerNodePanel`, rendered by `NodePanelHost`.
- expand (+ core/expand): ghost suggestions and tray. Features talk only via registries and commands.

## Checks
`pnpm install`, `typecheck`, `lint`, `test`, `build` pass. Not driven in a live Electron window.

## Known gaps (inherited)
- Dense centres overlap; no label collision avoidance; no automated canvas UI test.
- Concept/claim text read-only in panel; wikilinks not clickable; RQ link relevance not editable.
- Expand uses its own OpenAlex client in core/expand; swap to import-net's client later.
- Suggestions not cached on disk; duplicate detection only within the current project.
- Warning text uses #A83A0A (not #D9480F) for 4.5:1 contrast.
- Claim status labels exist in both canvas visual model and panel; claim badge colours in
  canvas painter are separate from CSS (canvas cannot use CSS classes).
