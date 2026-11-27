# 05 - Contracts: shared seams and ownership map

No feature logic here. Twelve slices run in parallel; each should only ADD files in its own folders.
R = `apps/desktop/src/renderer`, M = `apps/desktop/src/main`, S = `apps/desktop/src/shared`.

## Seams
- **Auto-discovery.** Every `R/features/*/index.ts(x)` and `M/features/*/index.ts` is loaded by `import.meta.glob`. Renderer: side effects at module load register commands, lenses, panels, slots; an exported `route: RouteDef` (with `order`) adds a rail button. Main: export `handlers: Handlers` (namespaces you implement) and optionally `setup()` (non-IPC wiring; runs after app ready). `collectHandlers` fails at start-up if a namespace has no implementation or two (tested).
- **API split.** `S/api.ts` only composes `S/api/<ns>.ts` (interface + `xMethods` runtime list). Stubs exist for every namespace; fill YOUR file. Import types from `@shared/api/<ns>` (main: relative). Preload is generic. Empty namespaces are `EmptyApi`; replace it.
- **Registries (R/registries, via `lib/registry.ts`):** `lenses` (`registerLens`, `useLenses`, `useActiveLens/setActiveLens`; default lens id `graph`), `nodePanels` (`registerNodePanel(kind, Component({node}))`, `NodePanelHost` renders it in the side panel), `nodeActions` (`registerNodeAction`, `useNodeActions(node)` for the context menu), `slots` (`registerSlot(name, id, C)`, `<Slot name=... />`; names in `SlotProps`: `reader.panel`, `reader.webview`, `graph.bottom`, `app.overlay`), plus `commands/registry` (existing).
- **Stores (R/stores):** `selection` (projectId, nodeIds, paperId; `selectNodes`, `openPaper`, `setProject`; open a paper = `openPaper(id); navigate('reader')` from `shell/router`), `graph` (`useGraph()` = core graph + transient ghost layer; `addGhosts`, `clearGhosts`, `setColourBy`), `manifest` (`useManifest()`). The shell mounts the sync hooks once (`useManifestSync`, `useGraphSync`); never fetch the graph yourself.
- **Moved:** command palette now lives in `features/palette/` (mounted via `app.overlay`); `features/graph` -> `graph-canvas` (route id `graph`); `features/inbox` -> `triage` (route id `triage`); `import` namespace split into `importNet` / `importFiles`. `shell/router` no longer imports routes, so features may import `navigate`.
- **Core / ui barrels** already export stub folders: `core/src/import/net`, `import/files`, `expand`; `ui/src/local-graph`. Avoid exporting the same name from two of them.
- **Styles:** each feature imports its own `.css` from its index; do not touch `styles.css`.

## Ownership
| Slice | Owns (add/edit freely) | Namespace file(s) + main feature | Uses |
|---|---|---|---|
| import-net | `core/src/import/net/`, `M/features/import-net/` | `api/importNet.ts` | settings.get (contact email) |
| import-files | `core/src/import/files/`, `M/features/import-files/`, `R/features/add-paper/` | `api/importFiles.ts` | command `add-paper`, slot `app.overlay` |
| graph-canvas | `R/features/graph-canvas/`, `M/features/graph/` | `api/graph.ts` | lenses (registers `graph`), `NodePanelHost`, `Slot graph.bottom`, node actions, graph/selection stores |
| graph-panel | `R/features/graph-panel/` | none | `registerNodePanel` for every kind |
| graph-claims-expand | `R/features/claims/`, `R/features/expand/`, `core/src/expand/`, `M/features/claims/`, `M/features/ghosts/` | `api/claims.ts`, `api/ghosts.ts` | `addGhosts`, node actions, claim commands |
| reader-pdf | `R/features/reader/`, `M/features/reader/`, `M/features/highlights/` | `api/reader.ts`, `api/highlights.ts` | `Slot reader.panel`, `Slot reader.webview`, `openPaper` |
| reader-web | `R/features/reader-web/`, `M/features/reader-web/` | `api/readerWeb.ts` | `registerSlot('reader.webview', ...)`; own partition, no preload |
| reader-panel | `R/features/reader-panel/`, `ui/src/local-graph/` | none (reads `highlights`, `papers`) | `registerSlot('reader.panel', ...)` |
| setup | `R/features/setup/` | none (`vault.manifest/saveManifest`) | manifest store |
| triage | `R/features/triage/`, `M/features/triage/` | `api/triage.ts` | route `triage`, `Slot graph.bottom` pill, `papers.setTriage` |
| palettes-settings | `R/features/palette/`, `coding-palette/`, `settings/`, `M/features/settings/` | `api/settings.ts` | `app.overlay`, command registry, `useKeybindings` input |
| table-matrix | `R/features/table/`, `matrix/`, `M/features/views/` | `api/views.ts` | `registerLens`, commands `open-table`/`open-matrix` (`setActiveLens` + `navigate('graph')`) |

Unowned and finished (append-only; a needed change goes to the orchestrator): `api/{vault,papers,concepts,history,search}.ts` and their main features, `R/features/welcome/`, `core/src/{model,vault,index,graph,commands}`.

## Must NOT edit (shared)
`S/api.ts`, `S/api/util.ts`, `M/ipc.ts`, `M/features/index.ts`, `M/features/collect.ts`, `preload/`, `R/lib/*`, `R/registries/*`, `R/stores/*`, `R/shell/*`, `R/commands/*`, `R/App.tsx`, `styles.css`, root configs, `pnpm-workspace.yaml`, and `packages/*/src/index.ts`. Need a new slot name, namespace, store field or registry? Do not hack around it: ask the orchestrator.
Dependencies: add only to the package.json you need and justify in your note; the orchestrator re-runs `pnpm install` to settle `pnpm-lock.yaml` conflicts.

## Known gaps
- Slot/namespace lists are closed by design; extending them is a deliberate shared edit.
- Graph selection highlights/fade, context menu rendering and the top bar are graph-canvas work; the registries only carry data.
