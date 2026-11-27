# 01 - Scaffold

Monorepo foundation: pnpm workspace, Electron shell, typed IPC, renderer shell, core history.

## Layout
- `packages/core` - pure TS (tsconfig has `types: []`, no DOM/Node). `History` (undo/redo, `{label, do, undo}` entries, async-safe) and `vault/manifest` (strata.json schema, `VAULT_DIRS`, name validation).
- `packages/ui` - `tokens.css` (all design colours as CSS variables), `components.css`, `Button`, `Chip` (status), `EmptyState`, `Icon`.
- `apps/desktop/src/shared/api.ts` - THE IPC contract (`StrataApi`: vault, settings, papers, graph, import, reader) plus `API_METHODS` (typed to match the interface exactly; preload builds `window.strata` from it).
- `apps/desktop/src/main` - `index.ts` (window, security), `ipc.ts` (`expose(ns, impl)`, `notImplemented`), `jsonStore.ts` (atomic JSON in userData), `smoke.ts`, `features/<name>/handlers.ts` wired in `features/index.ts`. `features/vault/session.ts` exposes `openVault()` for other main features.
- `apps/desktop/src/renderer` - `shell/` (rail, routes, router, `SidePanel` portal slot), `commands/` (registry, keybindings, palette), `toasts/`, `lib/` (`store`, `history`, `vault`), `features/<name>/index.tsx` (one folder per route; each exports `route`).

## How later agents extend
- New IPC: add to `StrataApi` and `API_METHODS`, implement in `main/features/<name>/handlers.ts`. The compiler flags what is missing.
- New screen: fill `renderer/features/<name>/`. Render into the right panel with `<SidePanel>...</SidePanel>`.
- Actions: `register({id,title,shortcut,run})` or `useCommands([...])`; shortcuts use `Mod+K` (Mod = Ctrl, Cmd on macOS). Reversible actions go through `history.execute({label,do,undo})` from `lib/history`; Mod+Z / Mod+Shift+Z are wired. Text inputs keep native undo.
- `toast(msg, {label, run})` for notices with an Undo action.
- ESLint enforces boundaries: core has no electron/react/node imports; renderer has no electron/node/main imports; features do not import each other.

## Decisions
- **Storage: `node:sqlite` works in Electron 45.5 (Node 24.22) with FTS5** (checked with `ELECTRON_RUN_AS_NODE=1`: create fts5 table, MATCH query). So no better-sqlite3, no native rebuild. Use `import { DatabaseSync } from 'node:sqlite'` in main only.
- Settings and recent vaults are separate JSON files in userData (`settings.json`, `recent-vaults.json`) so a settings patch can never clobber recents.
- apps/desktop is CommonJS (no `"type": "module"`) because sandboxed preloads must be CJS. `@strata/core` and `@strata/ui` ship as TS source and are bundled by Vite (`externalizeDeps.exclude`).
- CSP is injected into index.html only for production builds (dev needs inline HMR scripts): `default-src 'self'`, no remote origins, no inline scripts.
- Window: contextIsolation, sandbox, no nodeIntegration; navigation blocked, `window.open` denied (http(s) goes to the OS browser). Application menu removed on Linux/Windows so Ctrl+Z reaches the app.
- Dependencies: react, react-dom, @fontsource/inter, @fontsource/space-grotesk (offline fonts); dev: electron-vite, vite, vitest, eslint/prettier. No state, router or UI library; a 20-line store and a route list suffice.
- pnpm 11 needs `allowBuilds` for esbuild in pnpm-workspace.yaml. Electron 45 has no postinstall; it downloads its binary on first launch.

## Verification
`pnpm install && pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass. `pnpm --filter @strata/desktop smoke` (or `xvfb-run -a electron apps/desktop --smoke`) prints `SMOKE OK`; Chromium sandbox starts fine on this Linux, no flags needed.

## Known gaps
- Papers/graph/import/reader are typed stubs (empty data or "not implemented").
- No vault close/switch command yet; no Playwright e2e; dev-mode renderer has no CSP.
- macOS keeps the default menu, whose Cmd+Z role may intercept undo; revisit when testing on macOS.
- Vault folder gets only the directory skeleton and strata.json (no RQs/dimensions yet).
