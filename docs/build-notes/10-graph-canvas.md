# 10 - Graph canvas

Slice `graph-canvas`: the graph route and its two lenses (Research questions, By dimension). Folder: `renderer/features/graph-canvas/`.

## What it is
- **Route `graph`**: `index.tsx` renders the active lens from the lens registry, the floating `TopBar` (project switcher, jump-to-node search `Ctrl+J`, one tab per registered lens, status filter, colour-by, `+ Add` = command `add-paper`), `Slot graph.bottom` and `NodePanelHost`. Table/Matrix lenses appear in the same tab bar when they register.
- **Lenses** `graph` ("Research questions") and `graph-dimension` ("By dimension", groups by the colour-by dimension if it is a choice, else the first choice dimension). Both render `GraphCanvas`; switching lens remounts it, and `engine/scene.ts` carries node positions over so the change animates.
- **Rendering split**: sigma 3 (+ graphology) gives camera, pan/zoom and WebGL edges (edge colour/size by type, fading via `edgeReducer`). Sigma nodes have size 0. Nodes are drawn on an overlay canvas by `engine/paint.ts` because the design needs pills, tags, sticky notes and diamonds (`model/visual.ts` maps a node to its look). Suggested (ghost) edges are dashed and drawn by the overlay. Hit-testing uses the boxes the overlay drew, so what you see is what you click.
- **Interaction** (in `GraphCanvas.tsx`): hover card, click = `selectNodes` (neighbours stay, the rest fades to 16%), shift/ctrl-click adds, Esc clears, double-click paper = `openPaper` + `navigate('reader')`, right-click or Shift+F10 = menu of `useNodeActions` (this slice registers "Open in reader"), arrow keys move selection to the nearest node in that direction, `+ - 0` zoom/fit. Commands: `graph.fit` (Mod+0), `graph.zoom-in/out`, `graph.jump` (Mod+J).
- **Drag-to-connect**: press a paper, drag onto an RQ (`linkRq`, medium), a dimension value (`setValue`) or a claim (a popover asks supports/opposes/qualifies, keys 1-3, then `linkEvidence`). All through `mutate`, so Mod+Z undoes; a toast offers Undo. Valid targets get dashed halos while dragging. Rules in `model/connect.ts`.
- **Semantic zoom**: when `camera ratio > collapseRatio(paperCount, viewport)` (`model/cluster.ts`) papers are hidden and each anchor (RQ / value) becomes a bubble with its paper count; unanchored papers form one "Unsorted" bubble. 1,000 papers start collapsed at "fit". Double-click a bubble to zoom in.
- **Layout**: ForceAtlas2 in a module web worker (`engine/layout.worker.ts`, math in `layoutCore.ts`, client in `layoutClient.ts`). The worker is a normal bundled asset so the production CSP (`script-src 'self'`) allows it; no blob workers. Anchors (RQs or values) sit on golden-angle slots (`anchorSlot`, independent of count so slots never move) and are fixed, as is the project node at the origin. Edge weights depend on the lens (`edgeWeight`). `engine/flow.ts` orchestrates: stored positions are tweened in, free nodes are seeded next to their fixed neighbours then settled by the worker (400 iterations for a full layout, 120 for new nodes), then positions are saved. Existing nodes never move on later updates; new nodes are seeded next to their neighbours (`model/seed.ts`).
- **Persistence**: new `graph.layout/saveLayout` in `api/graph.ts`, stored by main in userData `graph-layouts.json` keyed by vault path, project and lens (`rq`, `dim:<id>`). Layout is view state, not vault data, so the vault stays clean.
- Legend (bottom-left, colour-by values + shape key), zoom/fit (bottom-right), empty state with "Add your first paper" and a Setup pointer when there is no project.

## Dependencies (justified)
`sigma@3` and `graphology` (camera, WebGL edges, graph model; the spec's stack) and `graphology-layout-forceatlas2` (the layout; its own worker uses blob URLs, so only its math is used in our worker). sigma 4 was not used: it is new and its API differs from what the spec's ecosystem documents.

## Large-vault check
`node apps/desktop/scripts/gen-vault.mjs <folder> 1000` (or `pnpm --filter @strata/desktop gen-vault <folder> 1000`) writes a fictional vault (8 RQs, 1 dimension, 40 claims, 15 concepts, deterministic). `genVault.test.ts` checks the script's output opens and builds a graph. `engine.test.ts` lays out 1,000 papers around fixed anchors (papers end nearest their own RQ, anchors unmoved). Measured in Electron under Xvfb with software GL: layout streams from the worker while the UI thread keeps painting (median frame 16.7 ms, one 106 ms long task at graph load; worst frames coincide with screenshot capture). Worker steps are ~8 iterations (~40 ms for 1,000 nodes), so cancel is prompt.

## Known gaps
- Claim/concept labels are single-line and truncated; dense centres (claims between RQs) overlap, no label collision avoidance.
- Table/Matrix lenses and node side panels are other slices; selecting a node with no registered panel shows no side panel.
- Collapsed bubbles are per anchor only; no hierarchical (RQ -> sub-cluster) levels.
- Positions are fitted by sigma's auto-rescale, so zoom level is not saved with the layout (saved views are a later slice).
- Touch input is handled by sigma's captor but drag-to-connect was only exercised with a mouse.
- No automated UI test of the canvas (verified by driving the built app over the Chrome debugging protocol: render, hover, select/fade, drag-to-connect with Undo toast, lens switch, semantic zoom).
