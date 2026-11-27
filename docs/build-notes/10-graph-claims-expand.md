# 10 - Graph claims + expand node

## What was built
- **New claim** (`R/features/claims/`): command `claim.new` (palette, `Mod+Shift+C`) and node action "New claim for this question" on RQ nodes. A native `<dialog>` (focus trap, Esc free; `Mod+Enter` saves) holds the statement plus RQ checkboxes; a selected RQ is pre-ticked. It saves through `claims.addClaim` wrapped in `mutate` (Mod+Z undoes) and selects the new claim node. Mounted via slot `app.overlay`.
- **Claim status badge**: status is already computed by core (`claimStatus` -> `GraphNode.claimStatus`: consensus / contested / single-source). `claims.css` ships the badge look as a CSS contract: `<span class="claim-badge" data-status={node.claimStatus}>`. Canvas and panel owners just use that class.
- **Expand node** (`R/features/expand/`): node actions "Show references" / "Show citing papers" on papers, plus palette commands of the same names for the selected paper, "Clear ghosts" and "Add selected suggestion to inbox". Results go to the shared graph store via `addGhosts(ghostLayer(...))` (dashed, `ghost:<openalexId>`, suggested `cites` edges). `suggestions.ts` keeps what is drawn (the store can only add or clear all, so it redraws from its own list). A floating `SuggestionTray` (slot `app.overlay`) shows lookup progress, and for a selected ghost its title, reason and **Add to inbox** / **Clear suggestions**.
- **Core** (`packages/core/src/expand/`): `fetchRelated` (OpenAlex lookup, injected `FetchJson`, polite-pool `mailto` only if set), `rankRelated` (drops library papers by OpenAlex id/DOI; score = library papers the candidate cites; ties by year; max 12; reason text), `ghostLayer` (nodes/edges). Tests use a fake fetch and fictional data.
- **API `ghosts`** (`shared/api/ghosts.ts`, `main/features/ghosts/`): `expand(projectId, paperId, direction)` and `addToInbox(projectId, ghostId)` (calls `addPaper` with the project, so it lands untriaged = inbox). Main remembers the works of recent expansions by id for `addToInbox`.

## Decisions
- `api/importNet.ts` was still empty when this slice ran, so the OpenAlex lookup lives in `core/expand` and `ghosts` main feature instead of calling import-net. It reads the contact email from `settings.json` (userData). Swap `fetchRelated` for import-net's client when it exists; nothing else changes.
- `NodeAction` has no "when" predicate, so the expand actions appear on ghost papers too and show a toast ("Select a paper in your library first"). A `when?(node)` on the registry would fix it.
- Ghost UI is a tray, not a node panel, because the panel registry is one component per kind and graph-panel owns `paper`.
- No new dependencies.

## Known gaps
- No panel "New claim" button: panels are graph-panel's; it can call `runCommand('claim.new')`.
- Suggestions are not cached on disk (spec's "cache outside the vault"); a restart needs a new lookup. Ghosts of both directions are capped at 12 each, references capped at 50 fetched.
- A DOI/OpenAlex match only covers papers of the current project; a paper in another project would be added again.
- Paper `cites` edges are not updated when a suggestion is added.
- Claim create/status UI not exercised in a running app (no graph canvas yet); only typecheck, lint, unit tests and build.
