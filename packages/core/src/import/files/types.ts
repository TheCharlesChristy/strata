import type { Paper } from '../../model/types'

/** The bibliographic part of a paper, before it has a citekey or any project data. */
export type PaperMeta = Omit<Paper, 'id' | 'addedAt' | 'projects' | 'notes'>

/** One reference read from a file, a DOI lookup or the manual form. */
export interface ImportRef {
  meta: PaperMeta
  /** Keywords / Zotero collections; applied to a matching option or kept in the notes. */
  tags: string[]
  /** Staging token of a dropped PDF to attach once the paper has its citekey. */
  pdf?: string
}

/** What the user is asked to confirm for one reference. */
export interface ImportItem {
  ref: ImportRef
  /** The library paper this reference duplicates, with the reason it was matched. */
  match?: { paperId: string; title: string; reason: string }
}

export interface ImportProposal {
  items: ImportItem[]
  /** References that duplicated an earlier reference of the same batch and were folded into it. */
  folded: number
}

/** The user's choice for one item: add as a new paper, or merge into an existing one. */
export interface ImportDecision {
  ref: ImportRef
  mergeInto?: string
}

export interface RqSuggestion {
  paperId: string
  rqId: string
  rqCode: string
  reason: string
}

export interface ImportResult {
  /** Citekey per decision, in order. */
  ids: string[]
  added: number
  merged: number
  suggestions: RqSuggestion[]
}
