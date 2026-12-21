import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { BrowserWindow, session, shell, WebContentsView } from 'electron'
import type { SavePdfResult, WebBounds, WebState } from '../../../shared/api/readerWeb'
import { storePdf } from './attachments'
import { httpUrl, knownPdfLink, looksLikePdf } from './urls'

/** Own persistent partition: sign-ins survive restarts and never mix with the app's session. */
const PARTITION = 'persist:reader'
const DOWNLOAD_WAIT_MS = 30_000
const EMPTY: WebState = {
  url: '',
  title: '',
  loading: false,
  canGoBack: false,
  canGoForward: false,
  hasPdf: false,
  pdfLink: null,
  popup: null,
}

let view: WebContentsView | null = null
let requested = ''
let popup: string | null = null
/** The page's own "PDF" link (`citation_pdf_url`, which publishers add for Google Scholar). */
let pdfLink: string | null = null
/** Pages whose server said they are PDFs (publishers' PDF links often have no ".pdf" in them). */
const pdfPages = new Set<string>()
const isPdfPage = (url: string) => looksLikePdf(url) || pdfPages.has(url)
/** A PDF shown in a frame of the current page (IEEE's viewer page does this). */
let framePdf: string | null = null
/** Resolves to the path of the latest PDF the page downloaded. */
let captured: Promise<string> | null = null
let capturedReady = false

/** Forgets the captured download and deletes its temp folder. */
function discardCapture(): void {
  const old = captured
  captured = null
  capturedReady = false
  old?.then((p) => rm(dirname(p), { recursive: true, force: true })).catch(() => undefined)
}

/** Registers partition-wide rules once: no permission grants, PDF-only downloads kept in a temp dir. */
function lockDownSession(): void {
  const ses = session.fromPartition(PARTITION)
  ses.setPermissionRequestHandler((_wc, _perm, done) => done(false))
  ses.setPermissionCheckHandler(() => false)
  ses.setDevicePermissionHandler(() => false)
  ses.webRequest.onHeadersReceived({ urls: ['http://*/*', 'https://*/*'] }, (details, done) => {
    const type = Object.entries(details.responseHeaders ?? {}).find(
      ([k]) => k.toLowerCase() === 'content-type',
    )?.[1]?.[0]
    if (type?.toLowerCase().startsWith('application/pdf')) {
      if (details.resourceType === 'mainFrame') {
        pdfPages.add(details.url)
        if (pdfPages.size > 100) pdfPages.delete(pdfPages.values().next().value!)
      } else if (
        details.resourceType === 'subFrame' &&
        details.webContentsId === view?.webContents.id
      )
        framePdf = httpUrl(details.url)
    }
    done({})
  })
  ses.on('will-download', (_e, item, wc) => {
    if (wc !== view?.webContents) return item.cancel() // only the reader page, not other contents
    if (item.getMimeType() !== 'application/pdf' && !looksLikePdf(item.getURL()))
      return item.cancel()
    discardCapture()
    const done = mkdtemp(join(tmpdir(), 'strata-dl-')).then(
      (dir) =>
        new Promise<string>((resolve, reject) => {
          const path = join(dir, 'download.pdf')
          item.setSavePath(path)
          item.once('done', (_ev, state) =>
            state === 'completed' ? resolve(path) : reject(new Error(`Download ${state}`)),
          )
        }),
    )
    captured = done
    done.then(() => captured === done && (capturedReady = true)).catch(() => undefined)
  })
}

function create(win: BrowserWindow): WebContentsView {
  lockDownSession()
  const v = new WebContentsView({
    webPreferences: {
      partition: PARTITION,
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  const wc = v.webContents
  // Publishers often reject Electron's default user agent.
  wc.setUserAgent(wc.getUserAgent().replace(/ (Electron|strata)\/\S+/gi, ''))
  const guard = (e: { preventDefault(): void }, url: string) => httpUrl(url) || e.preventDefault()
  wc.on('will-navigate', guard)
  wc.on('will-redirect', guard)
  // iframes too; the built-in PDF viewer's own frames are the one exception, or PDFs show blank.
  wc.on('will-frame-navigate', (e) => httpUrl(e.url) || isPdfViewer(e.url) || e.preventDefault())
  wc.setWindowOpenHandler(({ url }) => {
    popup = httpUrl(url)
    return { action: 'deny' }
  })
  wc.on('did-stop-loading', () => {
    void readPdfLink(wc)
    // Pages built by scripts (IEEE, ScienceDirect) may add the tag a little later.
    setTimeout(() => void readPdfLink(wc), 1500)
  })
  wc.on('did-navigate-in-page', () => void readPdfLink(wc))
  wc.on('did-start-navigation', (e) => {
    if (e.isMainFrame && !e.isSameDocument) {
      popup = null
      pdfLink = null
      framePdf = null
      discardCapture() // a download belongs to the page that started it
    }
  })
  win.contentView.addChildView(v)
  win.once('closed', () => (view = null))
  return v
}

/** Reads the page's citation_pdf_url in an isolated world, so page scripts cannot interfere. */
async function readPdfLink(wc: Electron.WebContents): Promise<void> {
  try {
    const value: unknown = await wc.executeJavaScriptInIsolatedWorld(1001, [
      {
        code: "document.querySelector('meta[name=\"citation_pdf_url\"]')?.content ?? ''",
      },
    ])
    const link =
      (typeof value === 'string' && value ? httpUrl(new URL(value, wc.getURL()).href) : null) ??
      knownPdfLink(wc.getURL())
    pdfLink = link && link !== wc.getURL() ? link : null
  } catch {
    pdfLink = wc.isDestroyed() ? null : knownPdfLink(wc.getURL()) // a tag that does not parse
  }
}

/** Chromium's built-in PDF viewer (a component extension with a fixed id) and its blob/data frames. */
const PDF_VIEWER = 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/'
const isPdfViewer = (url: string) => url.startsWith(PDF_VIEWER)

const rect = (b: WebBounds): Electron.Rectangle => ({
  x: Math.round(b.x),
  y: Math.round(b.y),
  width: Math.max(0, Math.round(b.width)),
  height: Math.max(0, Math.round(b.height)),
})

export async function show(url: string, bounds: WebBounds): Promise<void> {
  const target = httpUrl(url)
  if (!target) throw new Error('Only http(s) pages can be opened')
  const win = BrowserWindow.getAllWindows()[0]
  if (!win) return
  view ??= create(win)
  view.setBounds(rect(bounds))
  view.setVisible(true)
  if (requested !== target) {
    requested = target
    discardCapture()
    view.webContents.loadURL(target).catch(() => undefined) // failures show as a stopped load
  }
}

export const setBounds = async (b: WebBounds): Promise<void> => void view?.setBounds(rect(b))
export const hide = async (): Promise<void> => void view?.setVisible(false)

export async function state(): Promise<WebState> {
  const wc = view?.webContents
  if (!wc) return EMPTY
  const url = wc.getURL()
  return {
    url,
    title: wc.getTitle(),
    loading: wc.isLoading(),
    canGoBack: wc.navigationHistory.canGoBack(),
    canGoForward: wc.navigationHistory.canGoForward(),
    hasPdf: capturedReady || isPdfPage(url) || framePdf !== null,
    pdfLink,
    popup,
  }
}

export async function control(action: 'back' | 'forward' | 'reload' | 'stop'): Promise<void> {
  const wc = view?.webContents
  if (!wc) return
  if (action === 'back') wc.navigationHistory.goBack()
  else if (action === 'forward') wc.navigationHistory.goForward()
  else if (action === 'reload') wc.reload()
  else wc.stop()
}

/** Follows the page's own PDF link, as if the user clicked it; the download is captured as usual. */
export async function openPdfLink(): Promise<boolean> {
  const wc = view?.webContents
  if (!wc || !pdfLink) return false
  wc.loadURL(pdfLink).catch(() => undefined) // a PDF "navigation" turns into a download
  return true
}

export async function openExternal(url: string): Promise<void> {
  const target = httpUrl(url)
  if (target) await shell.openExternal(target)
}

const timeout = (ms: number) =>
  new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('Timed out waiting for the PDF')), ms),
  )

/** Stores the page's PDF in the vault: a finished download, else the current URL if it is a PDF. */
export async function savePdf(paperId: string, vaultPath: string | null): Promise<SavePdfResult> {
  const wc = view?.webContents
  if (!wc || !vaultPath) return { ok: false, reason: 'Open a paper and a project first' }
  try {
    if (!capturedReady && wc.isLoading())
      return { ok: false, reason: 'The page is still loading; try again in a moment' }
    const shown = isPdfPage(wc.getURL()) ? wc.getURL() : framePdf
    if (!capturedReady && shown) {
      wc.downloadURL(shown) // the PDF the page already shows, with the page's own sign-in
      // 'will-download' fires a moment later; wait for it rather than report "no download".
      for (let i = 0; i < 50 && !captured; i++) await new Promise((r) => setTimeout(r, 100))
    }
    if (!captured)
      return { ok: false, reason: 'Download the PDF from this page first, then save it' }
    const source = await Promise.race([captured, timeout(DOWNLOAD_WAIT_MS)])
    const path = await storePdf(vaultPath, paperId, source)
    discardCapture()
    return { ok: true, path }
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : String(e) }
  }
}
