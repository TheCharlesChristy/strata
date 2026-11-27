# 10 - reader-web: built-in browser pane

A native `WebContentsView` in partition `persist:reader` (no preload, sandbox on, contextIsolation on, nodeIntegration off), shown over a placeholder in the reader's `reader.webview` slot.

## Files
- `shared/api/readerWeb.ts` - contract: `show(url, bounds)`, `setBounds`, `hide`, `state()`, `control('back'|'forward'|'reload'|'stop')`, `openExternal(url)`, `savePdf(paperId)`.
- `main/features/reader-web/view.ts` - the one view (created lazily, kept alive across route changes, hidden with `setVisible(false)`), navigation guards, downloads, `savePdf`.
- `main/features/reader-web/urls.ts` - `httpUrl` (http(s) only), `looksLikePdf`. `attachments.ts` - `storePdf` (magic-byte check, safe id, atomic copy). Both unit-tested.
- `renderer/features/reader-web/WebPane.tsx` - toolbar + placeholder; registered with `registerSlot('reader.webview', 'web', WebPane)`.

## Behaviour
- Navigation: `will-navigate` and `will-redirect` are cancelled unless http(s); `show` throws for other schemes. All permission requests in the partition are denied. The Electron/app token is stripped from the user agent.
- Popups: always denied. The URL is exposed as `state.popup`; the pane shows a bar with "Open in browser" / "Dismiss" so the system browser opens only on a click.
- PDF capture: every download in the partition is intercepted; non-PDFs are cancelled, PDFs go to a temp dir. `Save PDF to library` uses the latest finished download; if the current page URL ends in `.pdf` it triggers `downloadURL` (uses the partition cookies) and waits up to 30 s. Result: `attachments/<paperId>.pdf` in the open vault (spec layout, section 4).
- Commands (shared registry, active while the pane is mounted): Browser back (Alt+Left), forward (Alt+Right), reload (Ctrl+R), Save PDF to library (Ctrl+Shift+S).
- Sync: placeholder bounds are pushed on ResizeObserver, window resize and a 250 ms poll (which also fetches `state()`), and the view is hidden on unmount.

## Decisions
- No new dependencies, no shared-file edits. State is polled because the preload only forwards `onChange`; avoids touching the shared preload.
- Address is a read-only display (no typed navigation): the pane opens the paper's URL and links navigate within it.
- Link to the paper is by convention (file name = citekey); the model has no attachments field or command yet.

## Known gaps
- The native view sits above all DOM, so overlays (palette, toasts, dialogs) are covered while the pane is visible; a host/overlay should call `hide`/`show` or the pane should hide when `app.overlay` is open.
- Keyboard focus inside the page stays in the page; the app shortcuts only work when focus is in the app UI (toolbar buttons work by Tab).
- The reader host must mount `<Slot name="reader.webview" paperId url />` and give it a sized container; the pane is untested in a running Electron (no display here).
- Capture of PDFs that need a click-through is manual: the user downloads, then saves.
- No attachment record is written to the vault index; reader-pdf can find the file by name.
