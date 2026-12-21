# Strata

A local-first desktop app for literature research, built around an interactive **knowledge graph**.

Research questions, papers, dimension values (methodology, dataset, metrics…), claims and your own concept notes are all nodes. Linking them is how you do research: connecting a paper to _◆ Case study_ records its methodology, and connecting it to a claim as _supports_ or _opposes_ builds the argument for your literature review. Tables, matrices and charts are secondary views of the same graph.

> **Status:** MVP in progress. The graph, import, review, reader, project setup and papers list all work in the desktop app; see "What works" below.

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

`pnpm e2e` drives the built app through: create a project in a temp folder, add two questions and a Methodology category, import a fictional BibTeX file, select a paper and link it to a question and undo, include a paper in review, and open the papers list. It uses a temp user-data directory and needs no network. On a machine without a display run `xvfb-run -a pnpm e2e`.

Two environment hooks exist for the test only: `STRATA_E2E_PICK=<dir>` replaces the native folder picker, and also makes enrichment requests fail offline. Neither is set in normal use. On this project's Linux CI-like box Electron's sandbox launched fine, so the sandbox stays on. If your kernel restricts unprivileged user namespaces and Electron aborts with a "sandbox" error, set `STRATA_E2E_NO_SANDBOX=1` to pass `--no-sandbox` to the test launch only (or fix the system, for example `sudo sysctl kernel.apparmor_restrict_unprivileged_userns=0`). Production code never disables the sandbox.

**Sample project:** `pnpm --filter @strata/desktop sample-vault ../../test-vaults/code-review-sample` builds a realistic project folder to explore: 26 real papers on LLM-assisted code review (metadata and abstracts fetched from OpenAlex, open-access PDFs from arXiv), with example research questions, dimensions, coding, notes, claims and concepts. The coding is an illustrative worked example, not a published dataset. Add `--no-pdfs` to skip the downloads. Open the folder with "Open a project folder".

**Use Strata from Claude Desktop or Claude Code (your Claude plan):** the installed packages (`.deb`, AppImage) ship the Strata connector (`apps/mcp`, an MCP server, bundled into one file; Node.js 22 or newer must be installed). From a source checkout, `pnpm build` builds it. Settings → Advanced → _Use Strata from Claude Desktop or Claude Code_ shows the exact command and config for the open project, for example:

```sh
claude mcp add strata -- node /path/to/strata/apps/mcp/dist/strata-mcp.mjs --vault /path/to/vault
```

Claude can then list and read papers (including PDF text), save a summary (kept apart from your notes) and suggest dimension values, which wait in the paper panel for you to accept. It runs locally over stdio only while Claude uses it.

## Installing on Ubuntu

Download the packages from a GitHub release, or from the **Release** workflow run in the Actions tab (artifact `strata-linux`). The `.deb` is recommended: it adds Strata to the app grid with its icon and puts `strata` on the PATH.

```sh
sudo apt install ./Strata-0.2.0-amd64.deb   # install
sudo apt remove strata                       # uninstall
```

**Updating:** Strata checks for a new release when it starts and says so. Settings → _Updates_ installs it with one click (a system dialog asks for your password, because apt installs it), then _Restart Strata_. From a terminal:

```sh
strata update           # download and install the newest release (sudo asks for your password)
strata update --check   # only say whether there is a newer one
strata version          # print the installed version
```

The repository is private, so the updater needs a GitHub sign-in that can read it: it uses `GH_TOKEN` or `GITHUB_TOKEN` if set, otherwise the GitHub CLI's (`gh auth login` once). An AppImage updates itself in place; a source checkout is updated with `git pull && pnpm install`.

The `.AppImage` runs without installing (`chmod +x Strata-*.AppImage`, then run it). On Ubuntu 22.04 and later it needs `libfuse2` (`libfuse2t64` on 24.04). On 24.04 it may also stop with a sandbox error, because AppArmor limits unprivileged user namespaces; use the `.deb` there.

The installed app keeps its settings in `~/.config/Strata`, apart from `pnpm dev` (`~/.config/@strata/desktop`).

**Building packages:** `pnpm --filter @strata/desktop dist:linux` writes the `.deb` and `.AppImage` to `apps/desktop/release/` (electron-builder; config in `apps/desktop/electron-builder.yml`). **Releasing:** bump `version` in `apps/desktop/package.json`, then push a matching tag (`git tag v0.1.0 && git push origin v0.1.0`). `.github/workflows/release.yml` builds the packages and publishes a GitHub release. To add macOS or Windows, add an entry to that workflow's matrix and a `mac:` or `win:` block to `electron-builder.yml`.

## What works

- A simple three-place layout: **Papers** (the home list), **Map** and **Project**, with Review, the reader and Settings reached from them. See [the UI redesign note](docs/design/ui-redesign.md)
- A project is one plain folder (Markdown/JSON, rebuildable index) with recent projects; backup and repair are in the command palette (Ctrl+K)
- Projects with research questions and categories (the Project screen, undoable)
- Import from DOI, BibTeX/RIS/CSL files and PDFs, with dedupe, OpenAlex enrichment and expand (references and cited-by)
- **Get missing PDFs** (Papers → _Get missing PDFs_): fetches free legal copies (Unpaywall, OpenAlex, Semantic Scholar, arXiv), then walks you through the rest with your university login: one click per paper in Strata's own browser (it saves the PDF and opens the next paper), or in your own browser while Strata watches Downloads and matches each PDF. Strata never signs in to or bulk-downloads from publishers
- Map with question, claim and category views, side panel per node type, claims, keyboard coding palette, undo
- Review mode for new papers, with suggestions that show their reason
- Reader with PDF.js and a sandboxed web pane, highlights, selection actions to claims
- Papers list (editable in place), citation output, settings
- Strata connector for Claude Desktop and Claude Code (MCP), so Claude works on your project under your own Claude plan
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
