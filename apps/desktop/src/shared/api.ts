/**
 * The single contract between renderer and main. One file per namespace under ./api; this file
 * only composes them. Main implements each namespace in src/main/features/<name>/ and preload
 * exposes the result as window.strata. Fill your namespace file first; the compiler then points
 * at everything that must follow.
 */
import { aiMethods, type AiApi } from './api/ai'
import { claimsMethods, type ClaimsApi } from './api/claims'
import { conceptsMethods, type ConceptsApi } from './api/concepts'
import { getPdfsMethods, type GetPdfsApi } from './api/getPdfs'
import { ghostsMethods, type GhostsApi } from './api/ghosts'
import { graphMethods, type GraphApi } from './api/graph'
import { highlightsMethods, type HighlightsApi } from './api/highlights'
import { historyMethods, type HistoryApi } from './api/history'
import { importFilesMethods, type ImportFilesApi } from './api/importFiles'
import { importNetMethods, type ImportNetApi } from './api/importNet'
import { papersMethods, type PapersApi } from './api/papers'
import { readerMethods, type ReaderApi } from './api/reader'
import { readerWebMethods, type ReaderWebApi } from './api/readerWeb'
import { searchMethods, type SearchApi } from './api/search'
import { settingsMethods, type SettingsApi } from './api/settings'
import { triageMethods, type TriageApi } from './api/triage'
import type { Methods } from './api/util'
import { updateMethods, type UpdateApi } from './api/update'
import { vaultMethods, type VaultApi } from './api/vault'
import { viewsMethods, type ViewsApi } from './api/views'
import type { VaultChange } from '@strata/core'

export type {
  Claim,
  Concept,
  GraphData,
  Paper,
  SearchHit,
  VaultChange,
  VaultManifest,
} from '@strata/core'
export * from './api/ai'
export * from './api/papers'
export * from './api/claims'
export * from './api/concepts'
export * from './api/settings'
export * from './api/vault'
export * from './api/update'

export interface StrataApi {
  vault: VaultApi
  settings: SettingsApi
  papers: PapersApi
  claims: ClaimsApi
  concepts: ConceptsApi
  history: HistoryApi
  graph: GraphApi
  search: SearchApi
  importNet: ImportNetApi
  getPdfs: GetPdfsApi
  importFiles: ImportFilesApi
  reader: ReaderApi
  readerWeb: ReaderWebApi
  highlights: HighlightsApi
  ghosts: GhostsApi
  triage: TriageApi
  views: ViewsApi
  ai: AiApi
  update: UpdateApi
}

/** Push notifications from main (not request/response), exposed next to the API on window.strata. */
export interface StrataEvents {
  /** Fires for every change to the open vault, ours and external edits. Returns an unsubscribe. */
  onChange(listener: (change: VaultChange) => void): () => void
}

export type Namespace = keyof StrataApi

/** Runtime list of every method of every namespace; preload builds window.strata from it. */
export const API_METHODS: { [N in Namespace]: Methods<StrataApi[N]> } = {
  vault: vaultMethods,
  settings: settingsMethods,
  papers: papersMethods,
  claims: claimsMethods,
  concepts: conceptsMethods,
  history: historyMethods,
  graph: graphMethods,
  search: searchMethods,
  importNet: importNetMethods,
  getPdfs: getPdfsMethods,
  importFiles: importFilesMethods,
  reader: readerMethods,
  readerWeb: readerWebMethods,
  highlights: highlightsMethods,
  ghosts: ghostsMethods,
  triage: triageMethods,
  views: viewsMethods,
  ai: aiMethods,
  update: updateMethods,
}

export const channel = (ns: string, method: string) => `${ns}:${method}`
export const CHANGE_CHANNEL = 'vault:changed'
