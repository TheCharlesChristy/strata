# 10 - get-pdfs: fill in missing PDFs

## What it does
A screen (Papers → _Get missing PDFs_, or "Get missing PDFs…" in Ctrl+K) that lists the project's papers
without a PDF, most important first, and fills them in two steps:

1. **Free copies.** For every missing paper, the existing open-access lookup (arXiv, Unpaywall, OpenAlex)
   finds and downloads a legal PDF. Sequential and throttled by the shared `Http` (150 ms per host, 3 s arXiv).
   Stops early on `needs-email`, `offline` or `rate-limited`; other misses just move on.
2. **The rest, by hand.** The user starts watching a folder (system Downloads by default, changeable), then
   opens each paper's page (DOI link, else its URL, arXiv or OpenAlex) **in their own browser**, signs in
   with their university login and saves the PDF. Strata matches each new PDF to a paper, attaches it as
   `attachments/<id>.pdf` and moves it out of Downloads. When it is not sure, it asks, preselecting the
   paper whose page was opened last.

## Why not automate step 2
Publishers forbid scripted downloads through institutional access and can block a whole university's
access for it. So Strata only opens one page per click and reacts to files the user saved; it never
signs in, scrapes or follows download links. The built-in web pane (reader) is a second manual route.

## Files
- `packages/core/src/pdfs/missing.ts` `missingPdfQueue` (priority: high RQ relevance, medium, included in
  review, rest; excluded and archived papers left out), `paperPageUrl`, `matchPdf` (DOI in the PDF, then
  PDF title, then file name; title match needs ≥0.85 Dice and a 0.1 lead over the runner-up, or a long
  file-name prefix). Tests in `pdfs.test.ts`.
- `apps/desktop/src/shared/api/getPdfs.ts` the contract (`window.strata.getPdfs`).
- `apps/desktop/src/main/features/get-pdfs/` `index.ts` (IPC, free-copy run, folder pref in
  `userData/get-pdfs.json`) and `watcher.ts` (`DownloadWatcher`, tested with a temp folder).
- `apps/desktop/src/renderer/features/get-pdfs/` the screen; a button on the Papers screen.
- `apps/desktop/e2e/get-pdfs.spec.ts` watches a temp Downloads folder, auto-matches one PDF, asks about another.

## Decisions
- The watcher polls (1.5 s) instead of `fs.watch`: renames from `.crdownload`/`.part` are missed or doubled
  on some systems. A file is read only once its size is unchanged across two polls and no partial file is next
  to it; files older than the start of watching, empty files and non-PDFs (e.g. a saved login page) are ignored.
- An existing attachment is never replaced by the watcher or the free run.
- Progress is polled by the screen, like `importNet.pdfProgress`.

## Known gaps
- Skips are per visit to the screen. Unmatched files and the "attached" list live in memory only.
- Matching relies on PDF metadata or file name; PDFs with neither (and no DOI in the first/last MB) are asked about.
