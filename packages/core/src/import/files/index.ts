// Owned by import-files: file import, dedupe, bibliography.
export { applyImport } from './apply'
export { parseAuthors } from './authors'
export { bibliography, parseReferences, type CslItem } from './csl'
export { findDuplicate, mergeMeta, normaliseDoi } from './dedupe'
export { pdfMeta } from './pdf'
export { planImport } from './plan'
export { suggestRqs } from './suggest'
export type {
  ImportDecision,
  ImportItem,
  ImportProposal,
  ImportRef,
  ImportResult,
  PaperMeta,
  RqSuggestion,
} from './types'
