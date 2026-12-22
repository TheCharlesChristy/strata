# 10 - get-pdfs: fill in missing PDFs

## What it does
A screen (Papers → _Get missing PDFs_, or "Get missing PDFs…" in Ctrl+K) that lists the project's papers
without a PDF, most important first, and fills them in two steps:

1. **Free copies.** For every missing paper, `findPdfSources` collects every legal open-access link (arXiv
   id, all Unpaywall copies, OpenAlex best copy and all locations, Semantic Scholar `openAccessPdf` and its
   arXiv id, then an arXiv title search, ≥0.9 similarity) and `downloadFirstPdf` takes the first link that
   really is a PDF (many lead to landing pages). Sequential and throttled by the shared `Http` (150 ms per host, 3 s arXiv).
   Stops early on `needs-email`, `offline` or `rate-limited`; other misses just move on.
2. **The rest, in Strata's browser (fastest).** _Go through them in Strata_ opens each paper's page in the
   built-in pane (`persist:reader` partition, so the university sign-in is remembered). Publishers tag their
   pages with `citation_pdf_url`; the pane reads it (isolated world) and shows **Get PDF**. One click loads it
   as the user's own navigation; the pane's `autoSave` stores the PDF on that paper and the next paper opens.
   A PDF is also recognised by its `content-type`, since publisher PDF URLs rarely end in `.pdf`.
   **IEEE Xplore** has no usable tag (its page is built by scripts), so `knownPdfLink` maps `/document/N` to
   its viewer `stamp.jsp?arnumber=N`; that viewer shows the PDF in a frame, so a PDF in a sub-frame of
   the page also counts and is saved with the page's own sign-in. The pane's frame guard lets through
   Chromium's built-in PDF viewer (`chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/`); blocking it
   made every PDF show as a blank dark box. If a site will not work in the pane,
   **Open in my browser** on the browse bar opens it externally and starts the Downloads watcher.
3. **The rest, in the user's own browser.** The user starts watching a folder (system Downloads by default, changeable), then
   opens each paper's page (DOI link, else its URL, arXiv or OpenAlex) **in their own browser**, signs in
   with their university login and saves the PDF. Strata matches each new PDF to a paper, attaches it as
   `attachments/<id>.pdf` and moves it out of Downloads. When it is not sure, it asks, preselecting the
   paper whose page was opened last.

## Why not automate steps 2 and 3 fully
Publishers forbid scripted downloads through institutional access and can block a whole university's
access for it. So every publisher download is one click by the user, one paper at a time: Strata never
signs in, never follows a PDF link by itself and never loops over papers on a publisher site.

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
