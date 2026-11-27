# Strata — Feature gap analysis (pre-development)

**Purpose:** a last check before coding, covering what is missing from REQUIREMENTS v0.2 that would most improve UX and *research velocity*: the time from "I have a question" to "I have a well-supported, written synthesis".

**Method:** I walked through the full research workflow (scope → discover → triage → read → code → synthesise → write → maintain) against the current spec, checked what comparable tools ship as of late 2026, and listed the decisions that are expensive to change once code exists.

---

## 0. The five biggest findings

1. **The spec models what papers *are*, not what they *say*.** Dimensions record a paper's methodology and dataset, but a literature review is built from **claims and evidence**: "LLM comments are accepted far less for logic than for style", supported by 2 papers and contradicted by 1. Without claim nodes, the graph shows the *shape* of the literature but can't help you write the synthesis. → Add **Claim nodes with supports/opposes edges** (§2.1). This is the single highest-leverage addition, and it fits the graph model well. The *discourse graph* model (Question → Claim → Evidence → Source) is proven in academic note-taking and has an open-source Obsidian plugin built on it.
2. **The graph has no built-in way to discover papers.** ResearchRabbit and Litmaps are popular because you can *expand* a paper into its references and the papers that cite it. Strata already gets citation data from OpenAlex, so **"expand node" (snowballing) on the graph** is cheap to build and changes how fast you find papers (§2.2).
3. **Velocity bottleneck = per-paper friction.** The current flow is open the paper → read → code dimensions → link RQs → write notes. The biggest time-savers are small: **fetch the open-access PDF automatically**, **hover a citation inside a PDF to preview it or add it to the inbox**, **a keyboard-first triage mode**, and a **"read next" queue** (§2.3–2.5).
4. **No path from graph to written output.** Researchers end up writing. Without an **outline board** (drag claims and papers into a review structure) and a **live-synced .bib/CSL export**, the work stays stuck in the tool (§2.6).
5. **Three architecture decisions are worth settling now** (§4):
   - **Storage:** files on disk (Obsidian-style) vs a single SQLite database.
   - **Graph rendering:** WebGL, needed for scale and semantic zoom.
   - **Tauri vs Electron for the embedded browser.** Tauri's multi-webview API is still behind an `unstable` flag, and you are on Linux, where Tauri uses WebKitGTK.

---

## 1. Workflow walkthrough: where time is lost today

| Stage | What the spec covers | What's missing | Velocity impact |
|---|---|---|---|
| **Scope** | RQs, dimensions, templates | Inclusion/exclusion criteria; a **search log** (query, database, date, hits) for reproducibility / PRISMA | Medium. Essential for systematic reviews and examiners |
| **Discover** | DOI/BibTeX import, AI related papers (C priority) | **Snowballing from the graph**, keyword search of OpenAlex/arXiv inside the app, **alerts** for new papers citing your core set, save from the built-in browser | **High** |
| **Triage** | Status To read/Reading/Read | **Triage mode** (abstract cards, include/exclude/maybe with keyboard), **dedupe and merging preprint↔published versions**, **read-next ranking** | **High** |
| **Read** | PDF reader, side panel, highlights→evidence (S) | **Auto-fetch the OA PDF** (Unpaywall/OpenAlex), **hover previews of in-text citations with add-to-inbox**, highlight colours mapped to meaning, a figure/table snapshot tool | **High** |
| **Code** | Dimensions, drag-to-connect, AI suggestions | **Keyboard coding palette**, **codebook** (definition + example per value), **quality/confidence appraisal**, batch AI extraction with a review queue | High |
| **Synthesise** | Lenses, matrix, concept notes | **Claims + supports/opposes**, a consensus/contested view per RQ, **freeform board/canvas**, automatic cluster labels | **Very high** |
| **Write** | Citation copy, BibTeX export | **Outline board → draft**, **auto-synced .bib/CSL-JSON**, Markdown writing with `[@key]` + Pandoc export (docx/LaTeX) | **Very high** |
| **Maintain** | Backups | **Retraction flags**, preprint-published updates, a research log/journal, "what changed since last week" | Medium |

---

## 2. Recommended features

Priority uses the spec's scale: **M** (add to MVP), **S** (soon after), **C** (later). Each item notes *why* it matters and *how it fits the graph*.

### 2.1 Claims, evidence and argument structure (synthesis)
| ID | Feature | Why | Graph fit | Pri |
|---|---|---|---|---|
| N-1 | **Claim node**: a short statement ("Acceptance is lower for logic comments"). Create one from a highlight, a note or the canvas | Claims are the unit you actually write about. Concepts (topics) aren't enough | A new node type with its own shape and colour | **M** |
| N-2 | **Typed edges**: paper/evidence → claim as *supports*, *opposes*, *qualifies*; claim → RQ as *answers*. Each edge carries a quote and page | Turns the graph into an argument map | Edge colour and style by type (green/red/grey); filter by type | **M** |
| N-3 | **Claim status**: *consensus*, *contested* or *single-source*, worked out from the edges | Shows at a glance where the literature agrees or conflicts | The node badge, plus a "Contested" lens | S |
| N-4 | **RQ answer view**: for an RQ, its claims ranked by support, with the evidence chain | This is the literature review's skeleton | The RQ side panel gets an "Answers" tab | S |
| N-5 | **AI contradiction finder**: flag pairs of claims that appear to conflict, and evidence that might be relevant but isn't linked | Catches what humans miss across 100+ papers | Ghost edges shown as suggestions | C |

### 2.2 Discovery from the graph
| ID | Feature | Why | Graph fit | Pri |
|---|---|---|---|---|
| N-6 | **Expand node**: right-click a paper → "Show references / Show citing papers". Papers not in your library appear as ghost nodes, ranked by overlap with your project | Snowballing is the most reliable way to find papers. ResearchRabbit is built around it | Ghost nodes, and one click adds a paper to the inbox | **M** |
| N-7 | **Seed recommendations**: "papers most connected to your Read set that you don't have" (co-citation / bibliographic coupling) | Finds the papers everyone cites that you're missing | A "Frontier" lens showing your graph plus a ring of candidates around it | S |
| N-8 | **Search inside the app** (OpenAlex, arXiv, Semantic Scholar) with results as cards you can drag onto the graph | Saves switching between search engine and app | Results go to the inbox | S |
| N-9 | **Watch / alerts**: get notified of new papers that cite your core papers or match a saved query | Keeps a long project current, which Litmaps's paid tiers are built around | The inbox gets an "New this week" section | S |
| N-10 | **Save from the built-in browser**: a button on any publisher or arXiv page captures metadata + PDF | Zotero Connector parity without needing a browser extension | Goes to the inbox | **M** |

### 2.3 Triage and prioritisation
| ID | Feature | Why | Pri |
|---|---|---|---|
| N-11 | **Triage mode**: a full-screen stack of title + abstract cards. Keys: `I` include, `X` exclude (with a reason), `M` maybe, `1-3` links an RQ | Screens 50 papers in minutes instead of opening each one | **M** |
| N-12 | **Read-next queue**: ranks To-read papers by RQ relevance × citation centrality × thin-RQ bonus, with an explanation for each ranking | Answers "what should I read now?", the question that stalls people most | S |
| N-13 | **Duplicate & version merge**: detect a preprint and its published version, merge them, keep notes, prefer the published metadata | Prevents a split graph and double coding | **M** |
| N-14 | **Exclusion reasons + PRISMA flow diagram** generated from the search log and triage decisions | Systematic reviews need this. It's tedious by hand | S |

### 2.4 Reading speed
| ID | Feature | Why | Pri |
|---|---|---|---|
| N-15 | **Fetch the open-access PDF automatically** (Unpaywall/OpenAlex `best_oa_location`) when a DOI is added | Removes the most common chore | **M** |
| N-16 | **Citation hover in PDFs**: hover `[23]` → a preview card (title, abstract, in library?) → "Add to inbox" | Turns reading into discovery without losing your place | S |
| N-17 | **Semantic highlight colours**: e.g. yellow = note, green = supports a claim, red = opposes, blue = method detail. Highlights become nodes or edges automatically | Coding happens *while* reading, not afterwards | S |
| N-18 | **Snapshot tool** for figures and tables, stored as evidence attached to a claim or note | Figures are often the key evidence | S |
| N-19 | **Reading sessions**: remembers where you are, estimates reading time, offers a focus mode, and optionally reads aloud (TTS) | Comfort and pacing for long reading days | C |

### 2.5 Coding ergonomics
| ID | Feature | Why | Pri |
|---|---|---|---|
| N-20 | **Keyboard coding palette**: `Ctrl+.` opens a quick-pick over all dimensions and values ("meth case" ⏎) | Dragging is intuitive but slow when coding 200 papers. You need both | **M** |
| N-21 | **Codebook**: each dimension value has a definition, inclusion rule and example paper, shown on hover while coding | Consistency over months; examiners ask "how did you classify?" | S |
| N-22 | **Quality / confidence appraisal** as a built-in dimension type (e.g. 1–5, or a checklist like CASP / risk-of-bias) | Weighting evidence is core to synthesis. Node size or opacity can show it | S |
| N-23 | **Batch AI extraction**: "suggest Methodology for all 40 uncoded papers" → a review queue with evidence quotes, accepted with keyboard | Elicit-style column extraction, but you check every value | S |
| N-24 | **Bulk edit from a lasso selection** on the graph | The graph-native version of multi-select in a table | S |

### 2.6 From graph to writing
| ID | Feature | Why | Pri |
|---|---|---|---|
| N-25 | **Outline board**: a freeform canvas (like Obsidian Canvas or tldraw) where you drag claims, papers and notes into sections. It's an ordered outline, not an auto-layout | The bridge between "mapped" and "written" | S |
| N-26 | **Auto-synced bibliography**: keeps `project.bib` / `project.json` (CSL) on disk up to date, with **stable citation keys** | Overleaf, Pandoc and Word plugins all work from a .bib file, so you get cite-while-you-write almost for free | **M** |
| N-27 | **Draft export**: outline board → Markdown with `[@key]` citations → Pandoc to docx/LaTeX/PDF, with a chosen CSL style | First draft in one click | S |
| N-28 | **Copy as evidence table / synthesis matrix** (Markdown/LaTeX/CSV) from any lens or selection | Every lit review chapter has these | **M** (already G-3, extend it to selections) |

### 2.7 Graph UX quality
These decide whether the graph *feels* like Obsidian or like a hairball.
| ID | Feature | Why | Pri |
|---|---|---|---|
| N-29 | **Semantic zoom**: zoomed out, clusters collapse into labelled bubbles ("RQ2 · 12 papers"). Zoomed in, they expand into individual nodes | The main defence against the hairball problem at 300+ nodes | **M** |
| N-30 | **Stable layouts**: adding nodes doesn't reshuffle the graph. New nodes settle near related ones, and existing positions barely move | People navigate a graph by its layout. Reshuffling destroys trust | **M** |
| N-31 | **Undo/redo + history** for all graph edits (edges, merges, codings) | Drag-to-connect makes mis-drops inevitable | **M** |
| N-32 | **Automatic clusters** (community detection) with editable labels, shown as soft outlines around groups | Reveals themes you didn't define | S |
| N-33 | **Path finder**: "how is paper A connected to claim B?" highlights the shortest paths | Feels magic and helps you build an argument | C |
| N-34 | **Time slider**: replay how your graph grew, or filter by publication year | Supervisor meetings; seeing how a field evolved | C |
| N-35 | **Hover preview cards everywhere** (Obsidian's page preview) and `Space` to quick-look a node | Progressive disclosure without changing screen | **M** (part of K-4) |
| N-36 | **Semantic similarity edges** from local embeddings (offline ONNX model): an optional "Similar" lens | Connects papers that don't cite each other | S |

### 2.8 Trust, maintenance and habits
| ID | Feature | Why | Pri |
|---|---|---|---|
| N-37 | **Retraction and correction flags** (Crossref / Retraction Watch data) shown as a warning badge on nodes | Citing a retracted paper is a serious error that's easy to avoid | S |
| N-38 | **Research log / daily note**: an automatic journal of what you read, coded and concluded, plus your own entries | Progress reports, supervisor meetings, and remembering why you decided something | S |
| N-39 | **"Since last time" digest** when a project opens: new papers, AI suggestions waiting, claims that changed status | Lowers the cost of coming back to a project after a break | C |
| N-40 | **Onboarding wow moment**: import a Zotero collection → the graph builds immediately with citation edges and clusters, *before any coding* | Time-to-value. People decide whether to keep using a tool in the first 10 minutes | **M** |

---

## 3. Smaller UX details worth building in from day one
- **A command palette for everything** (K-12) plus a listing of all shortcuts. Every graph action also works from the keyboard.
- **Global quick capture** (`Ctrl+Shift+N` from any screen): a DOI, URL or thought goes straight into the inbox.
- **Empty states that teach**, e.g. an empty RQ node says "Drag papers here or press `L` to link".
- **Explain-why everywhere**: every suggestion (AI, ranking, ghost node) shows its reason and source, a principle the mockups already follow.
- **Non-destructive by default**: archive, don't delete. Merges can be undone.
- **Performance budget**: opening a project in under 1 s, a lens switch animating in under 300 ms, smooth graph at 1,000 nodes.
- **Dark mode**, because long reading sessions need it.

---

## 4. Architecture decisions to settle *before* coding

### 4.1 Storage: plain files vs a single database
Much of Obsidian's appeal is that **your notes are Markdown files you own**.
- **Recommended hybrid:**
  - **Source of truth on disk**: notes, claims and concepts as `.md` files with YAML frontmatter; papers as `papers/<citekey>.md` (metadata + your notes); PDFs in `attachments/`; plus `project.bib`.
  - **SQLite as a rebuildable index and cache** for graph queries, layouts and search (Obsidian works the same way: files plus a cache).
- **Benefits:**
  - Syncs with Syncthing, Dropbox or git. A SQLite file in Dropbox risks corruption.
  - Survives the app.
  - Can be opened in Obsidian itself.
  - Diffs are human-readable.
- **Cost:** you need a file watcher and conflict handling. This is much harder to retrofit later, so decide now.

### 4.2 Graph rendering engine
- **Sigma.js + Graphology** (WebGL): handles thousands of nodes, comes with layout algorithms and community detection (Louvain), and makes semantic zoom feasible. **Recommended.**
- Cytoscape.js (Canvas): richer styling, but slows down sooner. Fine for the local graph and outline board.
- For the freeform **outline board** (N-25), consider **tldraw** or **React Flow**. That's a different interaction model from the force-directed graph.

### 4.3 Desktop shell (re-check the earlier Tauri recommendation)
- Tauri 2's **multi-webview** (embedding a real browser view next to the app UI) is still behind an **`unstable` feature flag** in the current docs.
- On **Linux**, Tauri renders with **WebKitGTK**, whose WebGL performance and site compatibility trail Chromium.
- Since the built-in browser and a WebGL graph are both core features and you develop on Linux, **Electron (Chromium everywhere, `WebContentsView` for embedded pages) is now the lower-risk choice**. Tauri remains viable if you accept the unstable API, or open papers in a separate window instead of a pane.
- **Suggestion:** spend a day on a spike. Render 1,000 nodes in Sigma.js and embed a publisher page on Linux in both shells before committing.

### 4.4 Identity and deduplication
- Give every paper a stable internal ID plus a **citation key** (e.g. `okafor2025automated`) that never changes once created, since writing depends on it.
- Store all external IDs (DOI, arXiv, OpenAlex, Semantic Scholar) so preprint and published versions can be merged (N-13).

### 4.5 Extensibility
- Obsidian's ecosystem is a large part of its value. You don't need a plugin API in v1. But route every action through a **command registry** and an **event bus** internally, so plugins (or AI agents, for example through a local MCP server) can drive the app later.

---

## 5. Proposed changes to the MVP

**Add to MVP (M):** N-1, N-2 (claims + typed edges) · N-6 (expand node) · N-10 (save from built-in browser) · N-11 (triage mode) · N-13 (dedupe) · N-15 (OA PDF fetch) · N-20 (coding palette) · N-26 (auto .bib) · N-28 (selection → table) · N-29, N-30, N-31, N-35 (graph UX quality) · N-40 (instant graph on import).

**Move later to make room:** K-9 wikilinks (S → C; claims cover much of the same need) · K-14 ghost gap nodes (keep the RQ panel's gap callout for MVP) · G-5 timeline (S → C).

**Decide now:** §4.1 storage model · §4.2 Sigma.js · §4.3 Electron vs Tauri spike · §4.4 citation-key policy.

**Additions to the data model:**
```
Claim(id, project_id, text, status[computed], created_from[note|highlight|manual])
Edge.type += supports | opposes | qualifies | answers | similar
Evidence(id, edge_id, quote, page, snapshot_path?)       -- or fields on Edge
Highlight(id, paper_id, page, rects_json, colour, meaning, linked_node?)
SearchLog(id, project_id, source, query, run_at, hits, imported)
TriageDecision(paper_id, project_id, decision, reason, decided_at)
Codebook entries → Dimension.options_json gains {definition, include_rule, example_paper_id}
```

---

## Sources
- ResearchRabbit's 2025 relaunch (citation map with customisable axes, iterative chaining): [Aaron Tay](https://aarontay.substack.com/p/researchrabbits-2025-revamp-iterative), [IntuitionLabs guide](https://intuitionlabs.ai/articles/ai-literature-mapping-tools-guide)
- Elicit (screening, extraction, synthesis reports): [Elicit review 2026](https://dev.to/incubadora_6c1fc80706dda7/elicit-ai-research-assistant-review-2026-43km), [Effortless Academic 2026 roundup](https://effortlessacademic.com/the-best-ai-tools-for-literature-review-in-2026/), [Rework 2026 list](https://resources.rework.com/tools/ai-tools/best-ai-tools-for-literature-review-2026)
- Zotero 8 (unified citation dialog, annotations as items, reader themes): [Zotero blog](https://www.zotero.org/blog/zotero-8/), [AlternativeTo](https://alternativeto.net/news/2026/1/zotero-8-brings-unified-citation-dialog-improved-reading-note-tabs-and-linux-arm-support)
- Discourse graphs (question/claim/evidence model; supports/opposes/informs relations): [Steps Towards an Infrastructure for Scholarly Synthesis](https://arxiv.org/html/2407.20666v2), [Obsidian Discourse Graphs plugin](https://community.obsidian.md/plugins/discourse-graphs), [Obsidian forum](https://forum.obsidian.md/t/discourse-graphs-plugin-for-knowledge-management/116432)
- Open-source neighbours: [Nexarag](https://science.ecosyste.ms/projects/808476), [nodus](https://www.opensourcealternatives.to/item/nodus), [Research Connected](https://community.obsidian.md/plugins/research-connected), [Poneglyph](https://forum.obsidian.md/t/poneglyph-plugin-create-a-living-academic-knowledge-graph/114547)
- Tauri multi-webview still `unstable`: [Tauri webview API docs](https://v2.tauri.app/reference/javascript/api/namespacewebview), [Tauri 2 beta announcement](https://v2.tauri.app/blog/tauri-2-0-0-beta/)
