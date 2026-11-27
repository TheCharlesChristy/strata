# 02 - Core: domain model, vault, index, graph, commands, IPC

All logic is in `packages/core` (no Electron/DOM; Node only in `testing/`). Main only adapts it to disk and IPC.

## Layout (packages/core/src)
- `model/` - `types.ts` (Project, RQ, Dimension+options with codebook fields, Paper, Claim, Concept, Note, Highlight, Edge, TriageDecision, SearchLog, SavedView), `citekey.ts` (surname+year+first significant word, a/b/c suffix), `slug.ts`.
- `vault/` - `Vault` (one library folder, many projects): `strata.json` + `papers|claims|concepts/<id>.md` (YAML frontmatter via `yaml`, body = notes/discussion). `VaultFs` interface; `codec.ts` entity<->markdown. Watcher events are debounced by the host (`scheduleFlush` -> `vault.flush()`); own writes are recognised by content and not re-announced. Changes: `{kind,id,op,origin:'self'|'external'}`. Unparseable files go to `vault.problems`, the rest keeps working.
- `index/` - `Index` over a tiny `SqlDb` interface: tables `nodes` (entity JSON), `edges`, FTS5 `fts`. `rebuild(vault)`, `attach(vault)` (incremental, serialised queue), `idle()`, `entities(kind)`, `search(q)` (prefix match, bm25, snippets), `neighbours(id, depth)`. Corrupt/outdated DB or any apply error -> reset + rebuild.
- `graph/` - `buildGraph(input, projectId, {colourBy})` is pure; nodes carry kind, label, status, colourKey, degree, ghost, year, inbox, thin, claimStatus. `claimStatus`: consensus (>=2 supporting papers, no opposition), contested, single-source.
- `commands/` - `createCommands(vault, history)`: addPaper, setStatus, linkRq/unlinkRq, setValue/clearValue, setTriage, archivePaper, addClaim/editClaim/archiveClaim, linkEvidence/unlinkEvidence, addConcept. Each is one `History` entry that writes files (undo restores the old file or deletes a created one); the index follows via vault changes.
- `testing/` - `MemoryFs`, in-memory SQLite (`node:sqlite`), fictional fixture vault.

## Desktop wiring
- `shared/api.ts`: new namespaces `claims`, `concepts`, `history`, `search`; `papers` now `list(projectId)`, `get(id)` plus the paper commands; `graph.get(projectId, colourBy?)`; `vault.manifest()/saveManifest()` (Setup edits projects/RQs/dimensions through these). Command name lists (`PAPER_COMMANDS`...) are the single source for types, preload and main (`main/features/forward.ts`). `window.strata.onChange(listener)` (see `StrataEvents`) pushes vault changes.
- `main/features/vault/`: `session.ts` (open vault = Vault + Index + History + commands; rebuilds the index on open, forwards changes to windows), `nodeFs.ts` (atomic temp+rename, recursive `fs.watch`), `sqliteSource.ts` (`.strata/index.sqlite`). Tests in `nodeFs.test.ts` use a real folder, real watcher and real SQLite.
- Renderer: `lib/vault.ts` `useRevision()` (re-fetch when it changes), `lib/mutate.ts` `mutate(label, apiCall)` ties a vault mutation to the renderer undo stack (Mod+Z steps main's history).

## Decisions
- Reading status, RQ links and dimension values live under `projects.<projectId>` in the paper frontmatter (per project). Archive is per project; a paper file is never deleted by archiving.
- File name = id (citekey/slug); frontmatter `id` is not trusted, so renames by hand cannot desync.
- Index stores entity JSON, so reads are cheap and rebuild is a straight re-read; no per-field columns until needed.
- No new dependencies beyond `yaml` (frontmatter); `node:sqlite` per 01 note.

## Known gaps
- Index is rebuilt in full on every vault open (fast for MVP sizes; incremental catch-up by mtime is possible later).
- Notes, highlights, search logs and saved views have types only; no files/commands yet. `Paper.cites` is filled by the import feature.
- Manifest edits are not undoable; a manual edit of strata.json that fails to parse is ignored until fixed (listed in `vault.problems`, not yet surfaced in the UI).
- Undo history is per open vault and not persisted across restarts.
