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

Welcome asks for one thing, a library name. The first project screen asks for a project name and, optionally, the
first question, and then goes straight to Papers. A user can add papers within three steps of launching the app.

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
