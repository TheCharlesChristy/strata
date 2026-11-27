import type { Author, TriageDecision } from '@strata/core'
import type { Methods } from './util'

/** An RQ that looks relevant to a paper, with the visible reason (never applied without confirmation). */
export interface RqSuggestion {
  rq: string
  reason: string
}

export interface TriageCard {
  id: string
  title: string
  authors: Author[]
  year: number | null
  venue: string | null
  abstract: string | null
  /** Ids of the RQs the paper is linked to in this project. */
  linked: string[]
  decision: TriageDecision['decision'] | null
  suggestions: RqSuggestion[]
}

export interface TriageApi {
  /**
   * The project's untriaged papers (not decided, not linked) plus any paper in `keepIds`, so cards
   * decided during a session stay available for undo. Order: oldest added first.
   */
  queue(projectId: string, keepIds: string[]): Promise<TriageCard[]>
}

export const triageMethods: Methods<TriageApi> = { queue: true }
