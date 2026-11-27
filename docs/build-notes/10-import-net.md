# 10 - import-net: network import and enrichment

## What it does
DOI -> Crossref; arXiv id/URL -> arXiv Atom API; OpenAlex for ids, abstract, references, cited-by; open-access PDF
lookup (arXiv, Unpaywall, OpenAlex `best_oa_location`) and download; citation edges among library papers.

## Files
- `packages/core/src/import/net/` (no DOM/Node imports; I/O injected via `NetEnv {fetch, sleep, now}`)
  - `types.ts` `NetResult<T>` (`{ok,value}|{ok:false,error:{kind,message}}`), error kinds, `PaperMeta`, `RelatedWork`.
  - `http.ts` per-host throttle (150 ms; arXiv 3 s), 15 s timeout, 10-minute / 200-entry GET cache, typed errors.
  - `ids.ts` `parseIdentifier` (DOI, arXiv new/old ids and URLs, OpenAlex id/URL).
  - `crossref.ts`, `arxiv.ts` (regex Atom parsing, no XML dependency), `openalex.ts`, `pdf.ts` (find + download).
  - `importer.ts` `createNetImporter(env, email)` facade: `resolve`, `references`, `citedBy`, `findPdf`, `downloadPdf`, `enrich`.
  - Tests: `net.test.ts` with fictional fixtures and a fake fetch in `core/src/testing/netFixtures.ts`.
- `apps/desktop/src/shared/api/importNet.ts` the contract (see below); `main/features/import-net/` (`index.ts`, `env.ts` Node-fetch adapter).

## Renderer API (`window.strata.importNet`)
`resolve(input)` -> `PaperMeta` for `papers.addPaper`; `references(openalexId)` / `citedBy(openalexId)` -> `RelatedWork[]`
(feed to `addGhosts`); `fetchPdf(paperId)` -> `{path:'attachments/<citekey>.pdf'}`; `pdfProgress(paperId)` -> `{received,total}|null`;
`enrich(paperId)`; `linkCitations()` (whole library). All return `NetResult`; they never reject for network trouble.
Error kinds the UI should handle: `needs-email` (show prompt linking to Settings), `no-open-access`, `offline`, `timeout`,
`rate-limited`, `not-found`, `invalid` (unrecognised input), `http`.

## Decisions
- Crossref is primary for DOIs; OpenAlex adds `openalexId`/abstract and fills gaps, and its failure never fails an import.
  DOIs unknown to Crossref (DataCite) and OpenAlex ids resolve through OpenAlex alone.
- arXiv PDFs are fetched directly without an email. Everything else follows the spec: no contact email -> `needs-email`
  before any request; then Unpaywall; then OpenAlex.
- `enrich` is one batch function: it fetches all targets first, then matches `referenced_works` to library OpenAlex ids, so
  citations among papers resolved in the same pass are found. Transient errors abort the batch; not-found skips a paper.
- Enrichment writes (`openalexId`, `doi`, `abstract` only when missing, `cites`) go straight to `vault.write`, not through
  history: they are derived data, and undo of "Add paper" should not be blocked by it.
- Contact email is read from `settings.json` (userData) via `readJson` per request, so this slice does not import the settings feature.
- PDF bytes are validated (`%PDF` header) so login/landing pages are never saved; written to `.part` then renamed.
- No new dependencies.

## Known gaps
- Progress is polled (`pdfProgress`) because `preload/` is shared and has no event channel besides `onChange`; a push event
  would need a small additive preload change.
- References/cited-by are capped (50 / 25, no paging). `linkCitations` only sees library papers that OpenAlex can resolve.
- The renderer does not call any of this yet: add-paper (import-files slice), expand node (graph-claims-expand) and the
  reader's "get PDF" action wire it up. Cache is in-memory only (lost on restart).
- Reverse citation direction (older paper cites a newly added one) is only refreshed by `linkCitations()`, not `enrich(id)`.
