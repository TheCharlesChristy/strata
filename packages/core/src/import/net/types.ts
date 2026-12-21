import type { Author, Paper } from '../../model/types'

/** The slice of a fetch Response we use; core has no DOM lib, so the host adapts the real fetch. */
export interface NetResponse {
  ok: boolean
  status: number
  headers: { get(name: string): string | null }
  text(): Promise<string>
  body: { getReader(): { read(): Promise<{ done: boolean; value?: Uint8Array }> } } | null
}

/** Host-provided I/O. `fetch` must reject with name "TimeoutError" when `timeoutMs` elapses. */
export interface NetEnv {
  fetch(url: string, init: { timeoutMs: number }): Promise<NetResponse>
  sleep(ms: number): Promise<void>
  now(): number
}

export type NetErrorKind =
  | 'offline'
  | 'timeout'
  | 'not-found'
  | 'rate-limited'
  | 'http'
  | 'invalid'
  | 'needs-email'
  | 'no-open-access'

export interface NetError {
  kind: NetErrorKind
  message: string
}

export type NetResult<T> = { ok: true; value: T } | { ok: false; error: NetError }

export const ok = <T>(value: T): NetResult<T> => ({ ok: true, value })
export const fail = (kind: NetErrorKind, message: string): NetResult<never> => ({
  ok: false,
  error: { kind, message },
})

/** What an import resolves to: ready for `papers.addPaper`. */
export type PaperMeta = Omit<Paper, 'id' | 'addedAt' | 'projects' | 'notes'>

/** A work found through citations (expand-node ghost candidate). */
export interface RelatedWork {
  openalexId: string
  title: string
  year?: number
  doi?: string
  authors: Author[]
  venue?: string
  /** OpenAlex ids of the works it cites; ranking counts overlap with the library. */
  references: string[]
}

/** Where an open-access PDF can be downloaded from. */
export interface PdfSource {
  url: string
  source: 'arxiv' | 'unpaywall' | 'openalex' | 'semanticscholar' | 'arxiv-title'
}
