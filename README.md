# Strata

A local-first desktop app for literature research, built around an interactive **knowledge graph**.

Research questions, papers, dimension values (methodology, dataset, metrics…), claims and your own concept notes are all nodes. Linking them is how you do research: connecting a paper to _◆ Case study_ records its methodology, and connecting it to a claim as _supports_ or _opposes_ builds the argument for your literature review. Tables, matrices and charts are secondary views of the same graph.

> **Status:** pre-development. The requirements and mockups are done, and the first milestone is the Electron validation spike (spec §6.1).

## Documents

- [Requirements (v0.3)](docs/REQUIREMENTS.md): the spec, data model, tech stack, MVP scope and build order
- [Feature gap analysis](docs/FEATURE_ANALYSIS.md): the reasoning behind the v0.3 additions
- [ADR-0001: Desktop shell](docs/adr/0001-desktop-shell.md): why Electron
- Mockups: a clickable design canvas (private Claude artifact) — https://claude.ai/artifact/4jSLKXZG8uL3nUUKm6FwWu

## Planned stack

Electron · React + TypeScript + Vite · Sigma.js + Graphology · PDF.js · Markdown vault + SQLite index · citation-js, OpenAlex, Crossref, Unpaywall · optional AI (bring your own key or a local model).

## Licence

[MIT](LICENSE)
