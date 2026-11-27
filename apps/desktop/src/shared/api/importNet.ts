import type { NetResult, PaperMeta, RelatedWork } from '@strata/core'
import type { Methods } from './util'

export type { NetError, NetErrorKind, NetResult, PaperMeta, RelatedWork } from '@strata/core'

export interface PdfProgress {
  received: number
  /** Null when the server did not say how big the file is. */
  total: number | null
}

/**
 * Network import and enrichment. Every method resolves to a typed result and never rejects for
 * network trouble: kind "offline"/"timeout"/"rate-limited" are retryable, "needs-email" means the UI
 * should prompt for the contact email in Settings, "no-open-access" means no legal PDF was found.
 */
export interface ImportNetApi {
  /** DOI, arXiv id/URL or OpenAlex id/URL -> metadata to pass to `papers.addPaper`. */
  resolve(input: string): Promise<NetResult<PaperMeta>>
  /** Works the given OpenAlex work cites (for expand-node ghosts). */
  references(openalexId: string): Promise<NetResult<RelatedWork[]>>
  /** Works citing the given OpenAlex work, most cited first. */
  citedBy(openalexId: string): Promise<NetResult<RelatedWork[]>>
  /** Downloads the open-access PDF to `attachments/<citekey>.pdf`; resolves with the vault-relative path. */
  fetchPdf(paperId: string): Promise<NetResult<{ path: string }>>
  /** Progress of a running `fetchPdf` (poll it); null when none is running for that paper. */
  pdfProgress(paperId: string): Promise<PdfProgress | null>
  /** Adds OpenAlex id, abstract and DOI to one library paper and refreshes its citation links. */
  enrich(paperId: string): Promise<NetResult<{ changed: boolean }>>
  /** Resolves every library paper in OpenAlex and rebuilds citation edges among them. */
  linkCitations(): Promise<NetResult<{ updated: number }>>
}

export const importNetMethods: Methods<ImportNetApi> = {
  resolve: true,
  references: true,
  citedBy: true,
  fetchPdf: true,
  pdfProgress: true,
  enrich: true,
  linkCitations: true,
}
