# Strata

A local-first desktop app for literature research, built around an interactive **knowledge graph**.

Research questions, papers, dimension values (methodology, dataset, metrics…), claims and your own concept notes are all nodes. Linking them is how you do research: connecting a paper to _◆ Case study_ records its methodology, and connecting it to a claim as _supports_ or _opposes_ builds the argument for your literature review. Tables, matrices and charts are secondary views of the same graph.

> **Status:** MVP in progress. The graph, import, triage, reader, setup, table and matrix lenses all work in the desktop app; see "What works" below.

## Getting started

**Prerequisites:** Node.js 22 or newer and pnpm 11 (`corepack enable`). On Linux, Electron needs the usual GTK/NSS libraries; `xvfb` is needed to run e2e without a display.

```sh
pnpm install     # install all workspaces
pnpm dev         # run the desktop app with hot reload
pnpm test        # Vitest unit tests (core and desktop; no network)
pnpm typecheck   # TypeScript strict, all packages
pnpm lint        # ESLint and Prettier check
pnpm build       # production build into apps/desktop/out
pnpm e2e         # build, then a Playwright (Electron) smoke test
```

`pnpm e2e` drives the built app through: create a vault in a temp folder, create a project with two research questions and a Methodology dimension, import a fictional BibTeX file, find a paper on the graph, link it to a question and undo, include a paper in triage, and open the table lens. It uses a temp user-data directory and needs no network. On a machine without a display run `xvfb-run -a pnpm e2e`.

Two environment hooks exist for the test only: `STRATA_E2E_PICK=<dir>` replaces the native folder picker, and also makes enrichment requests fail offline. Neither is set in normal use. On this project's Linux CI-like box Electron's sandbox launched fine, so the sandbox stays on. If your kernel restricts unprivileged user namespaces and Electron aborts with a "sandbox" error, set `STRATA_E2E_NO_SANDBOX=1` to pass `--no-sandbox` to the test launch only (or fix the system, for example `sudo sysctl kernel.apparmor_restrict_unprivileged_userns=0`). Production code never disables the sandbox.

**Sample vault:** `pnpm --filter @strata/desktop sample-vault ../../test-vaults/code-review-sample` builds a realistic vault to explore: 26 real papers on LLM-assisted code review (metadata and abstracts fetched from OpenAlex, open-access PDFs from arXiv), with example research questions, dimensions, coding, notes, claims and concepts. The coding is an illustrative worked example, not a published dataset. Add `--no-pdfs` to skip the downloads. Open the folder with "Open vault".

**Use Strata from Claude Desktop or Claude Code (your Claude plan):** the Strata connector (`apps/mcp`, an MCP server) is built by `pnpm build` and ships inside the installed app, which runs it itself, so Node.js is not needed there. Settings → _Use Strata from Claude Desktop or Claude Code_ shows the exact command and config for the open vault, for example (from the repo):

```sh
claude mcp add strata -- node /path/to/strata/apps/mcp/dist/strata-mcp.mjs --vault /path/to/vault
```

Claude can then list and read papers (including PDF text), save a summary (kept apart from your notes) and suggest dimension values, which wait in the paper panel for you to accept. It runs locally over stdio only while Claude uses it.

**Read aloud:** Listen in the reader (from the page you are on, stopping at the references) and in the inbox (title and abstract, key L). Speech comes from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0), running on your computer through kokoro-js and ONNX Runtime WebAssembly in a worker. The first Listen downloads the model (about 90 MB) from Hugging Face through the main process, which caches it in the app's user data folder; after that it works offline, and no text leaves the computer. Voice and speed are in Settings. The player shows the sentence being read (highlighted in the PDF or inbox card), what is generated ahead, and lets you skip between sentences. Up to four workers generate in parallel so a slow CPU can keep up; the first Listen of a session is slower while they load the model, and a heavily throttled CPU can still fall behind and pause between sentences. The app's page is served from `app://strata` with cross-origin isolation headers, so the model can use WebAssembly threads.

## Installing on Ubuntu

Download the packages from a GitHub release, or from the **Release** workflow run in the Actions tab (artifact `strata-linux`). The `.deb` is recommended: it adds Strata to the app grid with its icon and puts `strata` on the PATH.

```sh
sudo apt install ./Strata-0.1.0-amd64.deb   # install
sudo apt remove strata                       # uninstall
```

The `.AppImage` runs without installing (`chmod +x Strata-*.AppImage`, then run it). On Ubuntu 22.04 and later it needs `libfuse2` (`libfuse2t64` on 24.04). On 24.04 it may also stop with a sandbox error, because AppArmor limits unprivileged user namespaces; use the `.deb` there.

The installed app keeps its settings in `~/.config/Strata`, apart from `pnpm dev` (`~/.config/@strata/desktop`).

**Building packages:** `pnpm --filter @strata/desktop dist:linux` writes the `.deb` and `.AppImage` to `apps/desktop/release/` (electron-builder; config in `apps/desktop/electron-builder.yml`). **Releasing:** bump `version` in `apps/desktop/package.json`, then push a matching tag (`git tag v0.1.0 && git push origin v0.1.0`). `.github/workflows/release.yml` builds the packages and publishes a GitHub release. To add macOS or Windows, add an entry to that workflow's matrix and a `mac:` or `win:` block to `electron-builder.yml`.

## What works

- Vaults as plain folders (Markdown/JSON, rebuildable index), recent vaults, backup, export and repair
- Projects with research questions and dimensions (setup screen, undoable)
- Import from DOI, BibTeX/RIS/CSL files and PDFs, with dedupe, OpenAlex enrichment and expand (references and cited-by)
- Graph canvas with RQ and dimension lenses, side panel per node type, claims, keyboard coding palette, undo
- Inbox and triage mode with suggestions that show their reason
- Reader with PDF.js and a sandboxed web pane, highlights, selection actions to claims
- Table and matrix lenses, citation output, settings
- Strata connector for Claude Desktop and Claude Code (MCP), so Claude works on your vault under your own Claude plan
- Optional Claude integration (off by default, your own Anthropic API key stored encrypted): paper summaries kept apart from your notes, and suggested dimension values with a supporting quote that you accept one by one

## What's next

- Installer packaging and a signed release
- More AI: ask the graph, batch suggestions, suggested claims and related papers; outline board and draft export, alerts, claim status and Answers view
- In-app sync-conflict resolution; undoable enrichment; paging for references and cited-by
- Live-window checks of the PDF reader, web pane and drag and drop (the e2e smoke test covers only the main path)

## Documents

- [Requirements (v0.3)](docs/REQUIREMENTS.md): the spec, data model, tech stack, MVP scope and build order
- [Feature gap analysis](docs/FEATURE_ANALYSIS.md): the reasoning behind the v0.3 additions
- [ADR-0001: Desktop shell](docs/adr/0001-desktop-shell.md): why Electron
- Mockups: a clickable design canvas (private Claude artifact) — https://claude.ai/artifact/4jSLKXZG8uL3nUUKm6FwWu

## Planned stack

Electron · React + TypeScript + Vite · Sigma.js + Graphology · PDF.js · Markdown vault + SQLite index · citation-js, OpenAlex, Crossref, Unpaywall · optional AI (bring your own key or a local model).

## Licence

[MIT](LICENSE)
