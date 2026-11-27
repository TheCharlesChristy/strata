import type { Direction, GhostPaper } from '@strata/core'
import type { Methods } from './util'

/** Expand node: suggested papers from citations. Suggestions are never written to the vault. */
export interface GhostsApi {
  /** Works a paper cites (`references`) or that cite it (`citedBy`), best overlap with the project first. */
  expand(projectId: string, paperId: string, direction: Direction): Promise<GhostPaper[]>
  /** Adds a suggestion from the last expansion to the project as an untriaged paper; returns its id. */
  addToInbox(projectId: string, ghostId: string): Promise<string>
}

export const ghostsMethods: Methods<GhostsApi> = { expand: true, addToInbox: true }
