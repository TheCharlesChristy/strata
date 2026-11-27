import type { Highlight, NewHighlight } from '@strata/core'
import type { Methods } from './util'

/** Owner: reader-pdf (reader-panel reads them). Rects are fractions (0..1) of the page size. */
export interface HighlightsApi {
  list(paperId: string): Promise<Highlight[]>
  /** Undoable. Returns the new highlight's id. */
  add(highlight: NewHighlight): Promise<string>
  /** Undoable. */
  remove(paperId: string, id: string): Promise<void>
}

export const highlightsMethods: Methods<HighlightsApi> = { list: true, add: true, remove: true }
