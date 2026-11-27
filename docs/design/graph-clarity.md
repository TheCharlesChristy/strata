# Graph clarity: proposal (implemented)

**Problem:** the layout no longer crowds much, but the graph still doesn't *read*. With the sample vault, the Research questions view shows at once:
- 6 node types (project, questions, an objective, papers, claims, concepts);
- around 150 edges;
- 7 methodology colours, each in 3 status variants;
- text badges such as "SINGLE SOURCE".

Nothing tells the eye where to look, or what a position on the canvas means.

## What the research says
1. **Overview first, then zoom and filter, then details on demand** (Shneiderman's mantra). A graph view should answer one question at a glance and reveal the rest when you ask for it.
2. **Degree of interest:** show the part of the graph relevant to what you're looking at, and expand on demand. Don't draw the whole graph at full strength ([van Ham & Perer, *Search, Show Context, Expand on Demand*](https://aviz.fr/wiki/uploads/Teaching2015/SearchShowContextArticle.pdf); [DOI graphs](https://cs.au.dk/~hjschulz/pdfs/doigraph.pdf)).
3. **Hairballs come from edges, not nodes.** The fixes are filtering and bundling: keep the nodes and draw only the edges that matter ([grooming hairballs tutorial](https://cs.au.dk/~hjschulz/pdfs/tutorial2013.pdf); [edge filtering review](https://arxiv.org/pdf/1804.03261v2.pdf)).
4. **Too many node types and colours hurt overview.** Reserve visual distinctions for what matters, and group same-type neighbours into clusters ([GraphAware: challenges in KG visualization](https://de.slideshare.net/graphaware/challenges-in-knowledge-graph-visualization); [KG practitioner study](https://arxiv.org/html/2304.01311v4); [heritage KG interface](https://blogs.ntu.edu.sg/chriskhoo/2024/05/article-knowledge-graph-visualization-interface-for-digital-heritage-collections)).
5. **Tools that feel clean do very little at once.**
   - [Connected Papers](https://nesslabs.com/connected-papers) shows *only papers*: position = similarity, size = citations, colour = year.
   - Obsidian shows dots and faint lines, and labels [fade in only as you zoom](https://obsidian.md/help/plugins/graph). Hovering highlights a note's neighbours.

## Proposal: one question per view, edges on demand

### 1. Each view answers one question, with at most 3 node types
| View | Answers | Shows | Hidden |
|---|---|---|---|
| **Questions** (default) | Which papers inform which RQ, and where are the gaps? | RQs + papers | claims, concepts, values, project node |
| **Argument** (new) | What does the literature claim, and how strong is it? | claims + the papers that support, oppose or qualify them (+ concepts) | values, project node |
| **By dimension** (exists, works) | How do papers spread over methodology, setting…? | values + papers | everything else |
| **Citations** (new, Connected Papers style) | Which papers are foundational? | papers only; edges = citations; size = cited within project; colour = year | everything else |

The **project node is removed** everywhere. It links to everything, so it carries no information and pulls every edge to the middle.

### 2. Draw edges only on demand
- **At rest:** no edges at all. Membership is shown by **regions** (§3), not lines.
- **Hover or select** a node: its edges appear and everything not connected fades (as in Obsidian). In the Argument view, edges are coloured by type: green supports, orange opposes, grey qualifies.
- A "Show all links" toggle is still available for anyone who wants the hairball.

### 3. Show groups as regions, not spokes
- Each RQ (or value, or claim) gets a **soft tinted region** behind its papers, labelled with the RQ code and short text. Grouping by common region is the strongest Gestalt cue, and it replaces most of the edges.
- A paper linked to two RQs sits **where their regions overlap**, so "this paper serves RQ1 and RQ3" is visible without any line.
- **Thin RQs** have a small, dashed region, so gaps jump out.

### 4. Fewer visual channels at once
- **Colour:** one meaning at a time. Default to **reading status** (read / reading / to read, as 3 calm shades). "Colour by" a dimension stays available.
- **Shape:** dots for papers, labelled regions or pills for anchors. No text badges on the canvas: claim status becomes a small coloured dot, explained in the side panel.
- **Labels:**
  - RQ and claim labels are always shown, kept short (e.g. `RQ2 · Perception`, with full text on hover).
  - Paper labels appear only on hover, when selected, or when zoomed in close (the Obsidian approach).
- **Legend:** shows only what the current view uses, at most about 5 rows.

### 5. Keep the inbox off the canvas
Untriaged papers float at the edge today and look like clutter. They live in the inbox tray until they're triaged.

## Implementation plan (small, mostly existing code)
| Change | Where | Size |
|---|---|---|
| View definitions (which kinds each lens keeps; drop the project node; Argument and Citations lenses) | `graph-canvas/model/lens.ts` (`forLens`, anchors per lens) | S |
| Edges hidden at rest, shown for hover/selection, "Show all links" toggle | `GraphCanvas.tsx` edge reducer + a top-bar toggle | S |
| Group regions (smoothed hull or circle per anchor, overlap for shared papers) | `engine/paint.ts` (draw before nodes) | M |
| Default colour = status; badges → dots; label rules | `model/visual.ts`, `engine/paint.ts` | S |
| Legend per view | `ui/overlays.tsx` | S |
| Inbox papers off-canvas | `forLens` (exclude `inbox` papers) | XS |

Data, vault format and the side panel are unchanged. The simulation stays: regions are drawn around wherever the papers settle.
