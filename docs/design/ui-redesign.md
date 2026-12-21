# UI redesign: simple, minimal, one way to do each thing

## Why

The first interface grew screen by screen. A new user met a five-icon rail (Graph, Reader, Inbox, Setup, Settings),
a floating bar with about ten controls over the graph, a Setup page with column headers, up/down arrows and a live
preview, and a three-tab import dialog. Getting from an empty vault to a first coded paper took a route through four
screens and a lot of jargon (vault, dimension, lens, triage, inbox).

## The shape of the new app

Three places, always in the top bar, one project at a time:

| Place        | What it is                                                                            |
| ------------ | ------------------------------------------------------------------------------------- |
| **Papers**   | Home. Every paper in one list: search, filter by status, edit status and categories in place. Click a row for its details, double-click to read. |
| **Map**      | The graph, plus the matrix. One row of controls: the view, find, and an Options menu. |
| **Project**  | Research questions and categories, as two plain lists. Name, criteria and archive sit at the bottom. |

Everything else is reached from where you need it, not from a permanent menu:

- **Add papers** is a button in the top bar (and Ctrl+N), so it is the same everywhere. One input takes DOIs or links; one drop zone takes PDF, BibTeX, RIS and CSL-JSON. Entering details by hand is a quiet link.
- **Review** (the old Inbox and triage) opens from a banner on Papers, or a pill on the Map, only when new papers wait. It has a Back button.
- **Reader** opens from a paper and has a Back button. Its side panel puts notes and coding first; the connections graph is folded away.
- **Settings** is the gear. Library, citation style and export are on the page; contact email, repair, Claude and the connector are under Advanced.
- **Project switching** is the name next to the logo. "New project…" is in that menu.
- **Search** (Ctrl+K) finds papers, questions and commands. With nothing typed it lists only everyday commands.

## First run

(Superseded by round 2 below.) Welcome asks for one thing, a name, and goes straight to Papers. A user can add papers within three steps of launching the app.

## Vocabulary

Plain words in the interface; the data model keeps its names.

| Interface   | Code / files                  |
| ----------- | ----------------------------- |
| Library     | vault                         |
| Project     | project                       |
| Question    | research question (RQ)        |
| Category    | dimension                     |
| Review      | triage / inbox                |
| Map         | graph (lenses: Questions, Claims, Categories, Citations) |

## Visual language

- One typeface (Inter), hierarchy from size and weight. No second heading font.
- White surfaces, hairline borders, almost no shadow. One accent colour, used for the thing you can act on.
- Three button weights: primary (one per screen), default, quiet. Selection is a segmented control or a menu, not a row of loose buttons.
- Controls that are rarely needed (move, delete, merge, advanced settings) live in a small ⋯ menu or a disclosure, not on every row.
- Editable cells look like text until you point at them.

## What did not change

The vault format, the data model, import, enrichment, the graph engine, undo, the reader, the AI integration and the
Strata connector. This was a rework of navigation, copy and styling, so existing libraries open as before.

---

# Round 2: aggressive simplification

Round 1 made the screens calmer; round 2 removes whatever is not on the core path (add papers, decide, read, link,
see the map). If a feature is not needed in the first hour of a literature review, it is gone from the interface.
Its data stays in the files, so nothing in an existing folder is lost.

## A project is a folder

The "library" (vault) layer is gone. You create a project by naming it and choosing where it lives; opening a
folder opens that project. The project is created for you, so there is no first-run form. The project menu next to
the logo has two entries, Switch project… and Settings. Older folders that hold several projects still open, and the
menu then lists them.

## What was cut

| Area       | Cut                                                                                                                              |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Map        | Matrix view, Citations view, find box, Options menu and the first-run card. Only Questions, Claims and Categories remain.        |
| Project    | Archive, criteria, merge and move options, colour pickers, definitions. It is a name, questions and categories.                  |
| Add papers | Manual entry and the confirmation list. Papers are added at once (duplicates merge), with an Undo toast.                         |
| Review     | Maybe, the exclude-reason question and the Criteria toggle. It is Include, Exclude, Skip and Undo.                               |
| Papers     | The Year column; the year moved under the title.                                                                                 |
| Reader     | Tabs, "Show on map" and the connections mini-graph in the side panel.                                                           |
| Settings   | Library, Export a project and Repair sections. What stays: citation style, and under Advanced contact email, Claude, connector.   |

Backup and repair are still reachable from the command palette (Ctrl+K). Export is in Papers.

## Vocabulary

| Interface | Code / files           |
| --------- | ---------------------- |
| Project   | vault + project        |
| Question  | research question (RQ) |
| Category  | dimension              |
| Review    | triage / inbox         |
| Map       | graph                  |

## What did not change

The on-disk format, the data model, undo, the PDF reader, claims, the AI integration and the Strata connector.
