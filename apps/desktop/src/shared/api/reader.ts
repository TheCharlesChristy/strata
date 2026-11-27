import type { Methods } from './util'

/** Owner: reader-pdf. File access for the reader route. */
export interface ReaderApi {
  /** Bytes of `attachments/<paperId>.pdf`; null when the paper has no PDF attached. */
  pdf(paperId: string): Promise<Uint8Array | null>
}

export const readerMethods: Methods<ReaderApi> = { pdf: true }
