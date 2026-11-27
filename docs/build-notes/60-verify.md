# 60 - verify

## What was done
- Merged fix/core-main, fix/graph-reader (already in), fix/screens with `--no-ff`. Two conflicts, both against fix/core-main:
  - `import-files/index.ts`: kept the shared `attachments` helpers, dropped fix/screens' own mkdir/writeFile, kept `formatReferences`.
  - `core/commands/setup.ts`: kept fix/core-main's minimal diff-based undo (`applyChanges`) and added fix/screens' `removed` argument and `migrateSetup`.
- Added a Playwright (`_electron`) smoke test and `pnpm e2e` (root and apps/desktop).
- README: Getting started, sandbox note, what works, what's next.

## Key files
- apps/desktop/e2e/smoke.spec.ts, e2e/fixtures/papers.bib (five fictional papers)
- apps/desktop/playwright.config.ts, vitest.config.ts (excludes e2e from Vitest)
- main/features/vault/index.ts, main/features/import-net/env.ts: e2e hooks

## Decisions
- Test-only hooks via env `STRATA_E2E_PICK`: stands in for the native folder picker (the path still goes through the trusted `picked` set, so the production check is unchanged) and makes the net adapter reject, so enrichment is silent and offline. Cheaper than a mock layer.
- The test reads the graph through `window.strata` for link counts (robust against canvas rendering) and uses the UI for everything else.
- Electron's sandbox launched fine here under xvfb; no flag needed. `STRATA_E2E_NO_SANDBOX=1` exists in the spec for hosts that restrict user namespaces (documented in README).
- Prettier reformatted several files that earlier branches left unformatted.

## Results
install, typecheck, lint, test, build and e2e all pass.

## Known gaps
- Smoke test covers the main path only: no PDF reader, web pane, drag and drop or canvas pixel checks.
- No installer packaging yet.
- Carried-over gaps are listed in 30-integrate.md and the 40-fix notes.
