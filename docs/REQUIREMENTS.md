# Research Mapping App — Requirements (v0.3 draft, graph-first)

Working name: **Strata** (placeholder).

A local-first, single-user desktop app for literature research, **built around an interactive knowledge graph** in the spirit of Obsidian's graph view. Every research question, paper, dimension value, claim and idea is a node. Linking them is how you do research:
- A paper's methodology isn't a cell you fill in: it's an edge from the paper to the *Case study* node.
- A finding isn't buried in a note: it's a **claim** node with papers that *support* or *oppose* it.

The graph is the home screen and the main place you work. Tables, forms and charts still exist, as secondary views of the same graph.

> **v0.3 changes:** adds claims and argument structure, discovery from the graph (snowballing), triage, faster reading, writing output, graph UX requirements, file-based storage and updated stack decisions. The reasoning is in [FEATURE_ANALYSIS.md](FEATURE_ANALYSIS.md); items carried over from it are tagged *(FA N-x)*.

### Design principles
1. **The graph is the home screen and the workspace.** You open a project into its graph. Adding papers, coding them, taking notes, finding gaps and building arguments all happen on the graph or in a panel beside it.
2. **Connecting is coding.** Drag from a paper to a value, RQ or claim node to code it. Anything you can enter in a form, you can also do as an edge, and also with the keyboard.
3. **Lenses, not separate reports.** One graph rearranges itself by research question, by any dimension, by citations, by claims or along a timeline. Charts and tables are lenses too.
4. **Progressive detail.** Hover to preview, click for the side panel, double-click to open. You never have to leave the graph to see a node's details.
5. **Show what's missing.** The graph points out thin research questions, empty dimension combinations, contested claims, unread and uncoded papers, and candidate papers you don't have yet.
6. **Velocity over ceremony.** Optimise the per-paper loop: find → triage → read → code → claim. Every repeated action has a keyboard path and should take seconds.
7. **You own your data.** Plain files on disk, open formats, nothing hidden in a proprietary blob.
8. **Explain and confirm.** Every suggestion (AI, ranking, ghost node, suggested edge) shows its reason and source, and nothing becomes "real" until you confirm it.

## 1. Decisions made

| Topic | Decision |
|---|---|
| Platform | Desktop app, Windows/macOS/Linux, single user, no accounts |
| Shell | **Electron** ([ADR-0001](adr/0001-desktop-shell.md)). The built-in browser uses `WebContentsView` with its own persistent session. The core stays free of Electron code so the shell could be swapped later (e.g. Tauri 3 CEF or Electrobun once mature) |
| Storage | **Plain files are the source of truth + SQLite as a rebuildable index** (§4.1) |
| Graph engine | **Sigma.js + Graphology** (WebGL) for the main graph; Cytoscape.js or React Flow for small or local graphs; tldraw/React Flow for the outline board |
| Library | Standalone library. Import from Zotero, BibTeX, RIS, CSL-JSON and DOI. An auto-synced `.bib` goes out |
| AI | Optional, off by default. Bring your own key or a local model. Summaries kept **separate from the user's notes**. Every output labelled, sourced, confirmed and undoable |
| Terminology | "Subjects" → **Dimensions**. A paper's entry for a dimension is a **value**. Findings are **claims** |
| Core paradigm | **Graph-first.** Knowledge graph = home screen. Tables, forms and charts = secondary views |

## 2. Glossary

- **Project**: one piece of research (a thesis chapter, a literature review). It holds RQs, dimensions, papers, claims and concepts.
- **Research question (RQ)**: a question or objective. Papers link to the RQs they inform, and claims link to the RQs they *answer*.
- **Dimension**: something recorded for every paper, such as *Methodology*, defined once per project with a type (§4.3) and a **codebook**.
- **Value**: a paper's entry for a dimension (e.g. *Case study*). Choice values are graph nodes (◆).
- **Claim**: a short, citable statement about the world ("Developers accept bot comments on logic far less than on style"). Papers *support*, *oppose* or *qualify* it.
- **Evidence**: the quote, page, highlight or figure snapshot attached to an edge.
- **Concept**: your own idea or topic note, linked with `[[wikilinks]]`.
- **Lens**: a way of arranging the graph (by RQ, by a dimension, claims, citations, timeline, frontier, similarity).
- **Inbox**: papers added but not yet triaged or linked.
- **Ghost node**: a paper that's suggested but not in the library yet (from citations, recommendations or AI), drawn dashed.
- **Citation key**: a stable, human-readable paper ID (`okafor2025automated`) that never changes once created.
- **Reading status**: To read / Reading / Read / Excluded (with a reason). Stored per paper.

## 3. Functional requirements

Priority: **M** = MVP, **S** = should have soon after, **C** = could have later.

### 3.0 Knowledge graph workspace (the core of the app)

**Node types**
| Node | Looks like | Notes |
|---|---|---|
| Project | Dark pill, centre | One per graph |
| Research question / objective | Large outlined pill | Main anchors in the default lens |
| Paper | Circle. Fill = the "colour by" dimension. Filled = Read, semi-filled = Reading, hollow ring = To read | Size = citations within the project, links, quality, or none |
| Dimension value | Small diamond under its dimension hub (*Methodology › Case study*) | One node per option. Free-text values can be shown or hidden |
| **Claim** | Speech-bubble / tag shape, with a status badge (consensus / contested / single-source) | Created from highlights, notes or the canvas |
| Concept / idea note | Rounded square, sticky-note colour | Like Obsidian notes |
| Ghost paper | Dashed outline | Suggested, not in the library. One click → inbox |
| Cluster | A soft outline with a label, collapsing to a bubble when zoomed out | Automatic or user-defined |
| Author / venue | Optional, off by default | Co-author and venue maps |

**Edge types**
- paper→RQ *informs*, with a relevance level
- paper→value = a dimension value
- paper→claim *supports / opposes / qualifies*
- claim→RQ *answers*
- paper→paper *cites* (from OpenAlex)
- paper↔paper *similar* (embeddings, optional)
- note/concept→anything (via `[[wikilinks]]`)

Edges carry evidence (quote, page, snapshot) and a source (manual, wikilink, metadata, citation, AI) with a status (suggested / confirmed).

| ID | Requirement | Pri |
|---|---|---|
| K-1 | Opening a project opens its **graph**, which fills the window. Zooming and panning stay smooth with **1,000+ nodes** (WebGL) | M |
| K-2 | **Lenses** rearrange the same graph: *Research questions* (the default), *by any dimension*, *Claims*, *Citations*, *Timeline*, *Frontier* (N-7), *Similar* (N-36). Switching animates the nodes into place | M (RQ, dimension); S (others) |
| K-3 | **Colour by** any single-choice dimension or by RQ. **Size by** citations, links, quality or nothing. **Filter** by status, RQ, value, claim status or tag; everything else fades instead of disappearing | M |
| K-4 | **Hover** → preview card (everywhere, Obsidian-style). `Space` → quick-look. **Click** → highlight neighbours, fade the rest, open the **side panel**. **Double-click** a paper → reader *(FA N-35)* | M |
| K-5 | The side panel depends on the node type. **Paper**: status, connections grouped by dimension, claims, notes, AI summary, reference, Open paper. **RQ**: counts, status split, method mix, gaps, *Answers* (claims ranked by support). **Value**: its papers, side by side. **Claim**: supporting and opposing evidence. **Concept**: note + backlinks | M |
| K-6 | **Connect by dragging** from a paper onto an RQ, value or claim node. A quick prompt asks for relevance, edge type or evidence. Edges can be retyped or deleted from their menu | M |
| K-7 | **Add papers onto the graph**: drop a PDF, DOI or BibTeX file onto the canvas. **Suggested edges** are drawn dashed, with their source shown, and you confirm or reject each | M |
| K-8 | **Inbox tray**: new and untriaged papers wait here until they're triaged or placed | M |
| K-9 | **Concept nodes** + `[[wikilinks]]` in any note create edges | C *(was S; claims cover much of the need)* |
| K-10 | **Local graph**: neighbours 1–3 steps out from any node. Also built into the reader | M |
| K-11 | **Layout**: force-directed with a lens-specific pull. Nodes you drag stay **pinned**, and positions are saved per lens | M |
| K-12 | **Command palette** (Ctrl+K): jump to any node, run any action. All commands have shortcuts that can be listed | M |
| K-13 | Minimap, fit to screen, saved **views** (lens + filters + camera) | S |
| K-14 | **Gap highlighting**: thin RQs are marked, and missing RQ × value combinations appear as ghost cells/nodes. (The MVP keeps only the RQ panel's gap callout) | C |
| K-15 | **Ask the graph** (AI): answers highlight the nodes and edges they used, and can be saved as a view or a claim | C |
| K-16 | Export the view as PNG/SVG, and the graph as GraphML/JSON | S |
| K-17 | Every graph action can be done from the keyboard. There's a list view of the same nodes for accessibility | S |
| K-18 | **Semantic zoom**: when zoomed out, clusters and RQ neighbourhoods collapse into labelled bubbles ("RQ2 · 12 papers"); zooming in expands them *(FA N-29)* | M |
| K-19 | **Stable layout**: adding or removing nodes barely moves existing ones, and new nodes settle near their links *(FA N-30)* | M |
| K-20 | **Undo/redo + edit history** for edges, codings, merges and moves *(FA N-31)* | M |
| K-21 | **Expand node**: "Show references / Show citing papers" adds ghost nodes, ranked by overlap with the project *(FA N-6)* | M |
| K-22 | **Lasso / multi-select + bulk actions** (status, RQ, value, claim link) *(FA N-24)* | S |
| K-23 | **Automatic clusters** (Louvain) with editable labels shown as outlines *(FA N-32)* | S |
| K-24 | **Path finder**: shortest paths between two nodes *(FA N-33)* | C |
| K-25 | **Time slider**: replay how the graph grew, or filter by publication year *(FA N-34)* | C |

### 3.1 Projects
| ID | Requirement | Pri |
|---|---|---|
| P-1 | Create, rename, archive and delete a project (title, description, optional deadline) | M |
| P-2 | RQs/objectives: add, edit, reorder and delete. Each has a code (RQ1…), text and a kind. Can be created **on the graph** (setup screen) | M |
| P-3 | Define dimensions (§4.3): reorder, edit, merge or rename options, with migration of existing values | M |
| P-4 | Project templates (Systematic review, Empirical SE study, Blank) with suggested dimensions | S |
| P-5 | Copy dimensions and a codebook from another project | S |
| P-6 | Project summary in the project node's side panel: progress, RQ coverage, uncoded papers, waiting suggestions | M |
| P-7 | **Inclusion/exclusion criteria** for the project, shown during triage | S |
| P-8 | **Search log**: source, query, date, hits and how many were imported, recorded automatically for in-app searches and editable for outside ones *(FA N-14)* | S |

### 3.2 Papers
| ID | Requirement | Pri |
|---|---|---|
| L-1 | Add a paper by DOI, arXiv ID or URL, with metadata from Crossref/arXiv/OpenAlex | M |
| L-2 | Add a paper by hand | M |
| L-3 | Import BibTeX, RIS, CSL-JSON, or a Zotero export (collections → tags) | M |
| L-4 | Attach a local PDF, or store a link | M |
| L-5 | Reading status: To read / Reading / Read / **Excluded (with a reason)** | M |
| L-6 | Notes: markdown, several per paper, optionally tied to a quote, page or highlight | M |
| L-7 | Dimension values, by drag, side panel or the **keyboard palette** (L-14) | M |
| L-8 | Link to RQs with a relevance level | M |
| L-9 | Tags, rating, read/added dates | S |
| L-10 | Copy or export citations in any CSL style, and export BibTeX | M |
| L-11 | Live read-only sync from a local Zotero library | C |
| L-12 | **Fetch the open-access PDF automatically** (Unpaywall / OpenAlex `best_oa_location`) when a DOI is added *(FA N-15)* | M |
| L-13 | **Duplicate detection and merging**, including preprint ↔ published versions. Notes, edges and codings are kept, and the published metadata is preferred *(FA N-13)* | M |
| L-14 | **Keyboard coding palette** (Ctrl+.): quick search over all dimensions, values, RQs and claims ("meth case" ⏎) *(FA N-20)* | M |
| L-15 | **Stable citation key** generated once and never changed. All external IDs (DOI, arXiv, OpenAlex, S2) are stored | M |
| L-16 | **Retraction and correction flags** (Crossref / Retraction Watch), shown as a badge on nodes *(FA N-37)* | S |

### 3.3 Discovery and triage
| ID | Requirement | Pri |
|---|---|---|
| F-1 | **Triage mode**: full-screen title + abstract cards. `I` include · `X` exclude (with a reason) · `M` maybe · `1–9` link an RQ · `→` next. Criteria (P-7) shown alongside *(FA N-11)* | M |
| F-2 | **Save from the built-in browser**: one click on a publisher or arXiv page captures metadata + PDF into the inbox *(FA N-10)* | M |
| F-3 | **Instant graph on import**: importing a collection immediately builds the graph with citation edges and clusters, before any coding *(FA N-40)* | M |
| F-4 | **Read-next queue**: To-read papers ranked by RQ relevance × citation centrality × thin-RQ bonus, with the reason shown *(FA N-12)* | S |
| F-5 | **Search inside the app** (OpenAlex, arXiv, Semantic Scholar). Results arrive as cards for the inbox, and the search is logged (P-8) *(FA N-8)* | S |
| F-6 | **Frontier recommendations**: the most co-cited or coupled papers you don't have, shown as a ghost ring (Frontier lens) *(FA N-7)* | S |
| F-7 | **Watches / alerts**: new papers citing your core set or matching a saved query, shown in the inbox as "New this week" *(FA N-9)* | S |
| F-8 | **PRISMA flow diagram** generated from the search log + triage decisions *(FA N-14)* | S |

### 3.4 Paper detail (side panel)
| ID | Requirement | Pri |
|---|---|---|
| D-1 | Metadata, status, links, citation, RQ links, dimension values, claims, notes, attachments | M |
| D-2 | Every field can be edited in place | M |
| D-3 | **Open paper** → built-in reader | M |
| D-4 | AI summary in its own panel, labelled, never merged into notes | S |
| D-5 | Related papers in the project (citing, cited by, same values, similar) | S |

### 3.5 Built-in reader
| ID | Requirement | Pri |
|---|---|---|
| R-1 | Opens the PDF (PDF.js) or the URL in an embedded browser pane | M |
| R-2 | Side panel with the local graph, a click-to-connect value palette, notes, status, RQs and claims | M |
| R-3 | Text selection actions: Note · **Evidence → value/claim** · Link to RQ · **New claim** · New concept | M *(was S; this is how claims get made)* |
| R-4 | Tabs, each remembering its position | S |
| R-5 | The embedded browser keeps its cookies (sign in once) | M |
| R-6 | "Save PDF to library" from the browser pane (see F-2) | M |
| R-7 | **Citation hover**: hover an in-text reference → a preview card (title, abstract, in library?) → Add to inbox *(FA N-16)* | S |
| R-8 | **Highlight colours with meaning** (note / supports / opposes / method / custom). A highlight automatically creates the matching edge or evidence *(FA N-17)* | S |
| R-9 | **Snapshot tool**: capture a figure or table region as evidence *(FA N-18)* | S |
| R-10 | Focus mode, reading-time estimate, dark/sepia page themes, optional read-aloud *(FA N-19)* | C |

### 3.6 Claims and synthesis
| ID | Requirement | Pri |
|---|---|---|
| C-1 | **Claim nodes**: create them from a selection, a note, the canvas or the palette. Text + optional RQ link *(FA N-1)* | M |
| C-2 | **Typed evidence edges**: paper → claim *supports / opposes / qualifies*, each with a quote, page or snapshot. Claim → RQ *answers* *(FA N-2)* | M |
| C-3 | **Claim status**, worked out from the edges: consensus / contested / single-source, shown as a badge and usable as a filter. Weighted by quality (C-6) when that's set *(FA N-3)* | S |
| C-4 | **RQ Answers view**: claims for an RQ ranked by support, each with its evidence chain *(FA N-4)* | S |
| C-5 | **Claims lens**: claims as anchors with their evidence around them. Contested claims are highlighted | S |
| C-6 | **Quality / confidence appraisal** as a dimension type (score or checklist, e.g. CASP), used for node size and claim weighting *(FA N-22)* | S |
| C-7 | **AI contradiction finder**: flag claim pairs that seem to conflict, and relevant evidence that isn't linked, as ghost edges *(FA N-5)* | C |

### 3.7 Writing and output
| ID | Requirement | Pri |
|---|---|---|
| W-1 | **Auto-synced bibliography**: `project.bib` + `project.json` (CSL) kept up to date on disk, with stable keys, ready for Overleaf, Pandoc or Word plugins *(FA N-26)* | M |
| W-2 | **Copy or export as a table** (Markdown / LaTeX / CSV) from any lens, selection or comparison table *(FA N-28)* | M |
| W-3 | **Outline board**: a freeform canvas where claims, papers and notes are arranged into ordered sections *(FA N-25)* | S |
| W-4 | **Draft export**: outline → Markdown with `[@key]` → Pandoc to docx/LaTeX/PDF in a chosen CSL style *(FA N-27)* | S |
| W-5 | Copy an answer or claim "with citations" in the chosen style | S |

### 3.8 Visualisations (chart and table lenses)
Most visualisations are **graph lenses** (K-2). These stay as chart/table lenses in the same lens bar.

| ID | Visualisation | What it answers | Pri |
|---|---|---|---|
| G-1 | ~~Mind graph~~ → replaced by the graph workspace (3.0) | — | — |
| G-2 | **Dimension matrix / heatmap** (any × any, or RQ × dimension). Click a cell → its papers | "Which methods for which RQ? Where are the gaps?" | M |
| G-3 | **Comparison table** (papers × dimensions), exportable (W-2) | Literature-review summary table | M |
| G-4 | **RQ coverage** by status | "Which RQ is under-researched?" | S |
| G-5 | **Timeline lens** (lanes by dimension or RQ, citation edges) | "How has the field evolved?" | C *(was S)* |
| G-6 | **Citation lens**, sized by how often a paper is cited within the project | "Which papers are foundational?" | S |
| G-7 | Reading pipeline over time | Progress | C |
| G-8 | Value distribution for one dimension | "Which method is most common?" | S |
| G-9 | Export any visualisation as PNG/SVG | Figures for the thesis | S |

### 3.9 AI (optional, off by default)
| ID | Requirement | Pri |
|---|---|---|
| A-1 | Provider settings: bring your own key (Anthropic, OpenAI-compatible) or local (Ollama / LM Studio). Nothing leaves the machine until it's enabled, and you see what will be sent | S |
| A-2 | **Suggest dimension values** with evidence quotes. Accept, edit or reject each, and the source is recorded | S |
| A-3 | **Summarise paper** → a separate `AISummary` (model + date), never written into notes | S |
| A-4 | **Ask the graph / project chat** with cited answers that highlight on the graph (K-15) | C |
| A-5 | **Find related papers** ranked against the RQs (feeds F-6) | C |
| A-6 | All AI output is labelled and undoable. User text is never overwritten | S |
| A-7 | **Batch extraction**: "suggest values for N uncoded papers" → a review queue you can clear with the keyboard *(FA N-23)* | S |
| A-8 | **Suggest claims** from a paper's results section, as ghost claim nodes | C |

### 3.10 Habits and maintenance
| ID | Requirement | Pri |
|---|---|---|
| H-1 | **Research log**: an automatic daily journal of what you read, coded and claimed, plus your own entries (a daily note) *(FA N-38)* | S |
| H-2 | **"Since last time" digest** when a project opens *(FA N-39)* | C |
| H-3 | **Global quick capture** (Ctrl+Shift+N): a DOI, URL or thought → inbox | S |
| H-4 | **Codebook**: definition, inclusion rule and example paper for each value, shown on hover while coding *(FA N-21)* | S |

### 3.11 Data and settings
| ID | Requirement | Pri |
|---|---|---|
| S-1 | **Project folder ("vault") on disk** in a location the user chooses (§4.1). Safe to sync with Syncthing, Dropbox or git | M |
| S-2 | Full backup/export (zip of the vault). Per-project JSON/CSV export | M |
| S-3 | Light and dark themes | S |
| S-4 | Shortcuts for everything (see K-12, L-14) | M |
| S-5 | Rebuild the index from files ("repair"), and detect and resolve conflicts between synced copies | M |
| S-6 | Non-destructive by default: archive instead of delete. Merges can be undone | M |

## 4. Data model

### 4.1 Storage: files on disk + an index
The **vault folder is the source of truth**. SQLite is a cache/index that can always be rebuilt from it.
```
my-project/
  strata.json                 # project settings, RQs, dimensions + codebook, lens configs
  papers/<citekey>.md         # YAML frontmatter (metadata, ids, status, values, RQ links) + your notes
  claims/<slug>.md            # claim text in frontmatter; evidence links; discussion
  concepts/<slug>.md          # idea notes with [[wikilinks]]
  journal/YYYY-MM-DD.md       # research log (H-1)
  attachments/<citekey>.pdf   # PDFs, snapshots
  highlights/<citekey>.json   # PDF annotation geometry
  project.bib / project.json  # auto-synced bibliography (W-1)
  .strata/index.sqlite        # rebuildable: graph, search (FTS5), layouts, embeddings, history
```
Benefits: it syncs safely, it's readable without the app, it opens in Obsidian, and diffs work in git. The app needs a file watcher and handling for conflicts and partial writes.

### 4.2 Entities (logical model; persisted as above)
```
Project(id, title, description, deadline?, criteria_md, archived)
ResearchQuestion(id, code, text, kind[question|objective], order)
Dimension(id, name, description, type, options[{id, label, colour, definition,
          include_rule, example_paper_id}], order, required, colour_by_default)
Paper(id, citekey, title, authors, year, venue, type, doi?, arxiv_id?, openalex_id?,
      s2_id?, url?, abstract, csl_json, status[to_read|reading|read|excluded],
      excluded_reason?, rating?, quality?, retraction_status?, added_at, read_at?,
      merged_from[])
Attachment(id, paper_id, kind[pdf|snapshot|file], path, sha256, oa_source?)
Claim(id, text, rq_ids[], status[computed], created_from[highlight|note|manual|ai])
Concept(id, title, body_md, colour)
Note(id, paper_id?, body_md, highlight_id?, page?, created_at, updated_at)
Highlight(id, paper_id, page, rects, colour, meaning[note|supports|opposes|method|custom],
          text, linked_edge_id?)
Edge(id, from{kind,id}, to{kind,id},
     type[informs|value|supports|opposes|qualifies|answers|cites|similar|link],
     relevance?, evidence{quote?, page?, highlight_id?, snapshot_id?},
     source[manual|wikilink|metadata|citation|ai], status[suggested|confirmed], created_at)
  -- Paper→RQ and Paper→value are stored in the paper's frontmatter and shown as edges.
Citation(citing_paper_id, cited_paper_id | external_openalex_id)   -- cached from OpenAlex
GhostPaper(external_id, metadata, reason, source, score)          -- suggestions, cache only
AISummary(id, paper_id, body_md, model, created_at)               -- never merged into Note
AISuggestion(id, target, payload, evidence, status[pending|accepted|rejected])
SearchLog(id, source, query, run_at, hits, imported)
TriageDecision(paper_id, decision[include|exclude|maybe], reason?, decided_at)
NodeLayout(lens, node{kind,id}, x, y, pinned)                     -- index only
SavedView(id, name, lens, filters, camera)
HistoryEntry(id, at, action, before, after)                       -- undo/redo (K-20)
Tag(id, name) / PaperTag(paper_id, tag_id)
```

### 4.3 Dimension types
| Type | Example | Visualisation behaviour |
|---|---|---|
| Single choice | Methodology | Value nodes, colour, matrix axis, lens anchors |
| Multi choice | Evaluation metrics | Value nodes. Counted once per value |
| Short text | Dataset name | Grouped by exact value; can be promoted to a choice list |
| Long text | "How they implemented X" | Panel and tables only |
| Number | Sample size | Histogram, range filters, size-by |
| Yes/No | Open-source artefact? | Two-value grouping |
| **Quality / appraisal** | Score 1–5 or a checklist (CASP, risk of bias) | Size-by, claim weighting (C-6) |

Choice values can be added while coding ("+ Add new option" in the palette, or drop a paper next to a dimension hub). Each value has codebook fields (H-4).

## 5. Non-functional requirements
- **Local-first and private:** works fully offline. Network use is limited to metadata lookup, OA PDF fetching, citations/recommendations and AI, and each can be switched off.
- **Performance:**
  - The project opens in under 1 s (500 papers).
  - The graph runs smoothly at 1,000 nodes (target 60 fps panning) and stays usable at 5,000 with semantic zoom.
  - A lens switch animates in under 300 ms.
  - Search returns in under 100 ms.
- **Layout stability:** adding 10 papers moves existing nodes by less than 5% of the viewport on average (K-19).
- **Durable:** autosave, atomic file writes, schema migrations, a daily backup, the index can be rebuilt (S-5), and history can be undone (K-20).
- **Portable:** Windows, macOS, Linux (including ARM64).
- **Accessible:** keyboard-complete, WCAG AA contrast, a list view for every graph view, screen-reader labels on nodes.
- **Velocity targets (measured in usability tests):**
  - Time from opening the app to the first graph after a Zotero import: under 2 minutes.
  - Triage: under 10 s per paper.
  - Coding one paper's dimensions with the keyboard: under 30 s.

## 6. Tech stack

### 6.1 Shell decision
Decided: **Electron** — see [ADR-0001](adr/0001-desktop-shell.md) for the options considered (Tauri 2, Tauri 3 CEF, Electrobun, Wails v3, Qt).

Before building features, run a 2–3 day **Electron validation spike** on Linux:
- (a) Sigma.js + ForceAtlas2 with 1,000–5,000 nodes and semantic zoom.
- (b) A `WebContentsView` publisher page next to a React panel: sign-in survives a restart, and a PDF download is captured to the vault.
- (c) PDF.js rendering a 30-page PDF with a highlight layer.
- (d) `better-sqlite3` + FTS5 indexing 1,000 Markdown files, with chokidar picking up an outside edit.

**Repo layout:** `apps/desktop` (Electron main/preload/renderer via electron-vite) · `packages/core` (vault, index, graph model; no Electron imports) · `packages/ui` (React components). pnpm workspaces, Vitest, Playwright (Electron mode).

| Layer | Choice | Why |
|---|---|---|
| Shell | **Electron** (`WebContentsView` for the browser pane), electron-vite, Electron Forge or electron-builder | Chromium on every platform; reliable embedded browsing and WebGL ([ADR-0001](adr/0001-desktop-shell.md)) |
| UI | React + TypeScript + Vite, Radix/shadcn, TanStack Table | Mature and fast to build with |
| Main graph | **Sigma.js + Graphology** (ForceAtlas2, Louvain) | WebGL scale, clustering, semantic zoom |
| Local graph / boards | Cytoscape.js or React Flow; **tldraw** for the outline board | Richer styling for small graphs; freeform canvas |
| Charts | Observable Plot or Vega-Lite | Matrix, coverage, distributions; SVG export |
| Storage | Markdown + YAML files, gray-matter parser, chokidar watcher; **SQLite** (better-sqlite3) index + FTS5 | Files you own; a fast queryable index |
| PDF | PDF.js (pdfjs-dist) + a highlight/annotation layer | Standard |
| Citations | citation-js (BibTeX/RIS/CSL), CSL styles, Crossref, **OpenAlex**, Unpaywall, Semantic Scholar | Free and open APIs |
| Writing | Pandoc (bundled, or a detected install) | docx/LaTeX/PDF export |
| Embeddings | A local ONNX sentence-embedding model (optional) | Offline similarity and semantic search |
| AI | A provider-agnostic adapter (Anthropic, OpenAI-compatible, Ollama) | Bring your own key or a local model |
| Internals | A **command registry + event bus** that all UI actions go through | Command palette, undo, later plugins or MCP |

## 7. MVP scope (first release)

**MVP features:**
- **Graph core:** K-1, K-2 (RQ + dimension lenses), K-3–K-8, K-10–K-12, K-18–K-21
- **Projects:** P-1–P-3, P-6
- **Papers:** L-1–L-8, L-10, L-12–L-15
- **Discovery/triage:** F-1, F-2, F-3
- **Panel:** D-1–D-3
- **Reader:** R-1, R-2, R-3, R-5, R-6
- **Claims:** C-1, C-2
- **Output:** W-1, W-2
- **Lenses:** G-2, G-3
- **Data:** S-1, S-2, S-4, S-5, S-6

**Build order:**
0. Electron validation spike (§6.1) + vault format and index
1. Import (DOI, BibTeX, Zotero) + OA PDF fetch + dedupe + citation keys → **instant graph** (F-3)
2. Graph canvas: RQ lens, side panel, hover/click, semantic zoom, stable layout, undo
3. Coding: drag-to-connect, keyboard palette, inbox, triage mode
4. Reader: PDF.js + browser pane + local graph + selection actions → evidence and claims
5. Claims on the graph + expand node (snowballing)
6. Dimension lens, matrix and comparison-table lenses, auto `.bib`, table export
7. Next releases: AI (A-1–A-3, A-6, A-7), outline board + draft export, alerts/frontier, claim status and Answers view

## 8. Open questions
1. Reading status per paper (current choice) or per project? (With excluded-in-triage, a paper could be excluded in one project and core in another, which argues for **per project**.)
2. Should notes belong to the paper everywhere, or have a project-only option? (Files: `papers/<citekey>.md` is shared; project-specific notes could live in project folders.)
3. One vault per project, or one library vault with several projects inside? (This affects cross-project paper reuse; leaning towards a **single library vault with project subfolders**.)
4. Sharing beyond exports, e.g. a read-only HTML snapshot of a graph for a supervisor?
5. Should claims be shared across projects (a personal "knowledge base"), or kept per project?

## 9. Mockups
A clickable design canvas: https://claude.ai/artifact/4jSLKXZG8uL3nUUKm6FwWu

**Page "v2 · Graph-first"** (current direction):
- **A · Graph workspace (home):** lens switching; a side panel that changes with the node type.
- **B · Add & connect:** drop onto the graph, suggested dashed edges, inbox tray.
- **C · Reader with local graph:** click a value to connect it; `[[` links in notes.
- **D · Timeline lens:** lanes by methodology or RQ, citation edges.
- **E · Project setup as a graph.**
- **F · Ask the graph:** answers highlight the parts of the graph they used; gap view with suggested papers.

*Not yet mocked:* claims, triage mode, expand node, outline board.

**Page "v1 · Table-first"** (kept for reference, partly reused as secondary lenses): Project overview, New project setup, Library, Add paper, Paper detail, Reader, Mind graph, Matrix & charts, AI assistant.
