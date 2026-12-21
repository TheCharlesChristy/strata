import type { Methods } from './util'

/** Pixel rectangle in the app window's content area (CSS px). */
export interface WebBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface WebState {
  url: string
  title: string
  loading: boolean
  canGoBack: boolean
  canGoForward: boolean
  /** The page is a PDF or has downloaded one that "Save PDF to library" can store. */
  hasPdf: boolean
  /** The page's own link to its PDF (publishers' `citation_pdf_url` tag), if it has one. */
  pdfLink: string | null
  /** A new-window request the page made; opens in the system browser only if the user asks. */
  popup: string | null
}

export type SavePdfResult = { ok: true; path: string } | { ok: false; reason: string }

/** Owner: reader-web (built-in browser pane: a native view in partition `persist:reader`). */
export interface ReaderWebApi {
  /** Shows the pane at `bounds`; loads `url` unless it is already the requested page. http(s) only. */
  show(url: string, bounds: WebBounds): Promise<void>
  setBounds(bounds: WebBounds): Promise<void>
  /** Hides the pane (the page stays loaded). */
  hide(): Promise<void>
  state(): Promise<WebState>
  control(action: 'back' | 'forward' | 'reload' | 'stop'): Promise<void>
  openExternal(url: string): Promise<void>
  /** Opens `pdfLink` in the pane, as a click on the page's PDF button would; false when there is none. */
  openPdfLink(): Promise<boolean>
  /** Stores the page's PDF as `attachments/<paperId>.pdf` in the open vault. */
  savePdf(paperId: string): Promise<SavePdfResult>
}

export const readerWebMethods: Methods<ReaderWebApi> = {
  show: true,
  setBounds: true,
  hide: true,
  state: true,
  control: true,
  openExternal: true,
  openPdfLink: true,
  savePdf: true,
}
