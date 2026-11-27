import type { ImportDecision, ImportProposal, ImportRef, ImportResult } from '@strata/core'
import type { CitationStyle } from './settings'
import type { Methods } from './util'

/** A file the user dropped or chose: .pdf, .bib, .ris or .json (CSL-JSON). */
export interface ImportFile {
  name: string
  data: Uint8Array
}

/** Owner: import-files (file import, dedupe and merge, bibliography). Nothing changes until `apply`. */
export interface ImportFilesApi {
  /** Reads the files and proposes add/merge per reference; unreadable files are listed in `errors`. */
  propose(files: ImportFile[]): Promise<ImportProposal & { errors: string[] }>
  /** Same proposal for references from elsewhere (DOI lookup, manual form). */
  proposeRefs(refs: ImportRef[]): Promise<ImportProposal>
  /** Applies the confirmed decisions to a project as one undoable step; new papers land in its inbox. */
  apply(projectId: string, decisions: ImportDecision[]): Promise<ImportResult>
  /** The papers as formatted references (one per line) in a citation style, or as BibTeX. */
  format(ids: string[], style: CitationStyle | 'bibtex'): Promise<string>
}

export const importFilesMethods: Methods<ImportFilesApi> = {
  propose: true,
  proposeRefs: true,
  apply: true,
  format: true,
}
