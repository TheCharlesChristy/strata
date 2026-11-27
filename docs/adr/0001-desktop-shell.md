# ADR-0001: Desktop shell for Strata

**Status:** Accepted
**Date:** 2026-11-27
**Deciders:** Charles Christy

## Context

Strata is a local-first desktop app ([REQUIREMENTS.md](../REQUIREMENTS.md)). The "shell" is the framework that turns a web UI into a desktop app and provides windows, file access and a backend process. Four requirements decide which shell will work:

1. **A built-in browser pane (R-1, R-5, F-2).** Publisher sites (ACM, IEEE, Elsevier…) must load *inside* the app, next to the side panel, keep you signed in (persistent cookies), and let you capture the PDF. Most publishers refuse to be shown in an `<iframe>` (`X-Frame-Options`), so the shell has to offer a **real child browser view**, isolated from the app's privileged code.
2. **A WebGL graph with 1,000+ nodes (K-1, K-18).** Sigma.js needs a fast, consistent WebGL implementation. The developer works **on Linux**, where system webviews are weakest.
3. **Local data (S-1, S-5).** A Markdown vault on disk, a file watcher, SQLite (FTS5) as the index, Pandoc, and a local ONNX model later. This needs a capable backend runtime.
4. **A first desktop app, built by one developer.** Documentation, examples, community answers, and how well AI coding assistants know the framework all matter more than they would for a seasoned team.

PDF.js, React and the rest of the stack work in every option below, so they don't affect the decision.

## Decision

**Use Electron**, with TypeScript, Vite (via `electron-vite`) and Electron Forge or electron-builder for packaging. The built-in browser uses **`WebContentsView`** with its own persistent `session` partition.

Keep the app's core (vault, index, graph model, importers) in **plain TypeScript packages with no Electron imports**, behind a small "platform" interface. A later move to Tauri 3 (CEF) or Electrobun then means rewriting only the shell layer.

This replaces the "Electron vs Tauri spike" in §6.1 of the spec with a smaller **Electron-only validation spike** (see Action items).

## Options considered

### Option A: Electron (Chromium + Node.js) ✅
| Dimension | Assessment |
|---|---|
| Built-in browser | **Excellent.** `WebContentsView` is a stable, first-class API. Per-view `session` partitions give persistent, isolated cookies. `will-download` and `webRequest` make PDF capture straightforward |
| WebGL / rendering | **Excellent and identical on every OS.** The same bundled Chromium runs everywhere |
| Backend for local data | Node.js: `better-sqlite3` (FTS5), `chokidar`, `gray-matter`, `child_process` for Pandoc, `onnxruntime-node` |
| Beginner-friendliness | **Best available.** Largest community and documentation of any option. VS Code, Obsidian and Slack are built on it, and AI assistants know it well |
| Cost | Large installers (~100–200 MB) and higher idle memory (~150 MB+) |
| Maturity | Very high (OpenJS Foundation, frequent releases, a clear security checklist) |

**Pros:**
- Every hard requirement is solved with stable, well-documented APIs.
- It's the same platform as **Obsidian**, the closest existing product, which proves this kind of app works on it.
- One language (TypeScript) for UI and backend.

**Cons:**
- Size and memory.
- You must follow Electron's security checklist: `contextIsolation`, `sandbox`, no `nodeIntegration`, and a separate session for the browser pane.
- The Chromium version must be kept up to date.

### Option B: Tauri 2 (system webview + Rust)
| Dimension | Assessment |
|---|---|
| Built-in browser | **Weak.** Several webviews in one window is still an `unstable` feature flag |
| WebGL / rendering | On Linux it uses **WebKitGTK**, which differs between distros, GPU drivers and Wayland/X11. Several 2026 comparisons warn about this for WebGL-heavy UIs |
| Backend | Rust, plus plugins (`tauri-plugin-sql`, `fs`, `shell`) |
| Beginner-friendliness | Moderate. Any backend work beyond the plugins means learning Rust |
| Cost | Tiny installers (a few MB) and lower memory |

**Pros:** small, fast, a good security model.
**Cons:** fails requirements 1 and 2 on the developer's own platform, and adds a second language.

### Option C: Tauri 3 with the CEF (Chromium) runtime
| Dimension | Assessment |
|---|---|
| Built-in browser | Child webviews are possible, but multi-webview is still behind `unstable` |
| WebGL / rendering | Chromium on Windows, macOS and Linux, which fixes Option B's rendering problem |
| Maturity | **Alpha** (3.0.0-alpha.x, Oct–Nov 2026). "APIs may still change before the stable release." Windows renderers run unsandboxed |
| Cost | The size advantage disappears: "bundles are hundreds of megabytes larger than with wry", and the first build downloads about 1 GB |

**Pros:** Rust backend, and Chromium consistency.
**Cons:** alpha software for a first project, Rust, and it ends up as large as Electron. **Worth revisiting once it's stable.**

### Option D: Electrobun (Bun + system webview or bundled CEF)
| Dimension | Assessment |
|---|---|
| Built-in browser | **Good on paper.** The `<electrobun-webview>` tag embeds a separate native browser view with `partition`, `sandbox` and `navigation-rules` attributes. Whether a partition isolates cookies isn't stated in the docs |
| WebGL / rendering | Chromium if `bundleCEF: true`, otherwise WebKitGTK on Linux |
| Backend | Bun (TypeScript, built-in SQLite) |
| Maturity | Young: v1 reached in 2025–26, now v2.x. Some users (JetBrains is listed), but a far smaller community and many features still labelled experimental |
| Cost | Small installers with the system webview. With CEF it's similar to Electron |

**Pros:** TypeScript everywhere, a modern design, and a good fit for embedding.
**Cons:** you'd be one of the early adopters debugging the framework itself, with few examples for a first desktop app. **The most interesting alternative. Re-evaluate in 12 months.**

### Option E: Wails v3 (Go + system webview)
- In **beta** (v3.0.0-beta.x, 2026), with WebKitGTK on Linux (the same problem as B).
- A published advisory says its JavaScript bridge "is exposed to every frame in the WebView. Do not embed untrusted third-party content". That directly conflicts with requirement 1.
- **Rejected.**

### Option F: Qt (PySide6 / QtWebEngine)
- QtWebEngine is Chromium, so the browser pane and WebGL would be fine, and Python may be familiar.
- But the UI would either be Qt widgets (no Sigma.js, PDF.js or React ecosystem) or a web UI inside QtWebEngine, which is Electron with extra steps and fewer examples.
- Packaging is heavier, and LGPL/commercial licensing adds work.
- **Rejected.**

## Trade-off analysis

- **The size and memory argument for Tauri disappears for this app.** Strata *needs* Chromium for a consistent built-in browser and WebGL on Linux. Every option that provides it (Electron, Tauri 3 CEF, Electrobun with CEF) ships Chromium and ends up at a similar size. The remaining differences are maturity and language, and Electron wins on both for a first project.
- **Risk is concentrated in three features**: the browser pane, the WebGL graph and the vault/index. Electron has stable, documented answers to all three today. Tauri 2 answers none of them well on Linux. Tauri 3 and Electrobun answer them with alpha or young APIs.
- **The cost of being wrong is kept low** by isolating the core from the shell (see Decision). If Tauri 3 CEF or Electrobun matures, only the shell layer would need porting.

## Consequences

- **Easier:**
  - The built-in browser pane, capturing PDFs, using one language end to end, finding examples and answers, and getting AI help.
  - Matching Obsidian-like behaviour.
- **Harder:**
  - Installers are about 100–200 MB, and baseline memory is higher.
  - You have to follow the security rules: `contextIsolation`, `sandbox`, a strict CSP, a typed `contextBridge` preload API, and a separate untrusted session for the browser pane.
  - You need to keep up with Electron's roughly 8-week major release cycle.
- **Revisit:**
  - When **Tauri 3 is stable** with the CEF runtime and stable multi-webview.
  - When **Electrobun** has 12+ months of stable 2.x releases.
  - If installer size becomes a real complaint from users.

## Action items

1. [ ] **Electron validation spike (2–3 days)**, replacing the Electron vs Tauri test in the spec's §6.1. Build:
   - (a) A Sigma.js graph with 1,000–5,000 nodes plus ForceAtlas2 on Linux: check frame rate and how semantic zoom feels.
   - (b) A `WebContentsView` pane loading a publisher page next to a React panel: sign-in persists across restarts, and a PDF download is captured to the vault.
   - (c) PDF.js rendering a 30-page PDF with a highlight layer.
   - (d) `better-sqlite3` + FTS5 indexing 1,000 Markdown files, with chokidar picking up an external edit.
2. [ ] Scaffold the repo:
   - `apps/desktop` (Electron main, preload and renderer via electron-vite).
   - `packages/core` (vault, index, graph model; no Electron imports).
   - `packages/ui` (React components).
   - Use pnpm workspaces, Vitest and Playwright (Electron mode).
3. [ ] Add the Electron security checklist to `CONTRIBUTING.md` and write the typed preload API from the start.
4. [x] Update REQUIREMENTS §1 and §6 once this ADR is accepted.

## Sources

- Tauri 3 CEF runtime docs (platforms, alpha status, bundle size, sandbox): [CEF](https://v3.tauri.app/develop/cef/), [Webview runtime](https://v3.tauri.app/develop/webview-runtime/); version history: [crates.io tauri-runtime-cef](https://crates.io/crates/tauri-runtime-cef/versions); adopters' notes: [openclaw issue](https://github.com/arcforgelabs/openclaw/issues/21), [hazel PR](https://github.com/MapleTechLabs/hazel/pull/612), ["Tauri is turning into Electron"](https://siri-dev.vercel.app/blog/tauri-is-turning-into-electron-and-thats-a-good-thing)
- Tauri 2 multi-webview still `unstable`: [Tauri webview API](https://v2.tauri.app/reference/javascript/api/namespacewebview)
- Electrobun: [v1 announcement](https://blackboard.sh/blog/electrobun-v1/), [compatibility](https://framework.blackboard.sh/electrobun/guides/compatability/), [changelog v1.18](https://framework.blackboard.sh/electrobun/guides/changelog/v1-18-0/), [GitHub](https://github.com/blackboardsh/electrobun), [Better Stack comparison](https://betterstack.com/community/guides/scaling-nodejs/tauri-vs-electron-vs-deno-vs-electrobun/)
- Wails v3 beta status and frame-exposure advisory: [Wails changelog](https://docs-preview.wails.io/changelog/), [v3.0.0 release note](https://newreleases.io/project/github/wailsapp/wails/release/v3.0.0)
- Electron vs Tauri 2026 (size, memory, WebKitGTK caveats): [tech-insider](https://tech-insider.org/tauri-vs-electron-2026/), [DEV: real trade-offs](https://dev.to/gethopp/tauri-vs-electron-performance-bundle-size-and-the-real-trade-offs-1el4), [Hackernoon: six months with Tauri](https://hackernoon.com/six-months-with-tauri-the-benefits-and-the-bill), [pkgpulse](https://www.pkgpulse.com/guides/electron-vs-tauri-2026)
