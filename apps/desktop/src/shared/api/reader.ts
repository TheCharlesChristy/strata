import type { Methods } from './util'

/** Owner: reader-pdf. PDF access for the reader route. */
export interface ReaderApi {
  open(paperId: string): Promise<void>
}

export const readerMethods: Methods<ReaderApi> = { open: true }
