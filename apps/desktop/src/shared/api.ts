/**
 * The single contract between renderer and main. One namespace per feature.
 * Main implements each namespace in src/main/features/<name>/; preload exposes
 * the result as window.strata. Add methods here first; the compiler then
 * points at everything that must follow.
 */
import type {
  Claim,
  Commands,
  Concept,
  GraphData,
  Paper,
  PaperStatus,
  SearchHit,
  VaultChange,
  VaultManifest,
} from '@strata/core'

export type { Claim, Concept, GraphData, Paper, SearchHit, VaultChange, VaultManifest }

export interface VaultInfo {
  path: string
  name: string
}

export interface Settings {
  /** Sent to OpenAlex/Unpaywall "polite pool" requests. Never hardcoded. */
  contactEmail: string
}

export interface PaperSummary {
  id: string
  title: string
  year: number | null
  status: PaperStatus
}

/** Undoable vault mutations, forwarded to the open vault's commands (main keeps one history). */
export const PAPER_COMMANDS = [
  'addPaper',
  'setStatus',
  'linkRq',
  'unlinkRq',
  'setValue',
  'clearValue',
  'setTriage',
  'archivePaper',
] as const
export const CLAIM_COMMANDS = [
  'addClaim',
  'editClaim',
  'archiveClaim',
  'linkEvidence',
  'unlinkEvidence',
] as const
export const CONCEPT_COMMANDS = ['addConcept'] as const

type CommandsOf<T extends readonly (keyof Commands)[]> = Pick<Commands, T[number]>

export interface StrataApi {
  vault: {
    /** Creates `<parent>/<name>` as a new vault and opens it. */
    create(input: { parent: string; name: string }): Promise<VaultInfo>
    open(path: string): Promise<VaultInfo>
    /** Native folder picker; null when cancelled. */
    choose(): Promise<string | null>
    recent(): Promise<VaultInfo[]>
    /** strata.json of the open vault: projects, research questions, dimensions, settings. */
    manifest(): Promise<VaultManifest>
    saveManifest(manifest: VaultManifest): Promise<void>
  }
  settings: {
    get(): Promise<Settings>
    set(patch: Partial<Settings>): Promise<Settings>
  }
  papers: CommandsOf<typeof PAPER_COMMANDS> & {
    /** Papers of a project that are not archived. */
    list(projectId: string): Promise<PaperSummary[]>
    get(id: string): Promise<Paper | null>
  }
  claims: CommandsOf<typeof CLAIM_COMMANDS> & { list(projectId: string): Promise<Claim[]> }
  concepts: CommandsOf<typeof CONCEPT_COMMANDS> & { list(projectId: string): Promise<Concept[]> }
  /** Undo/redo of the mutations above; each returns the label of the step, or null when empty. */
  history: { undo(): Promise<string | null>; redo(): Promise<string | null> }
  graph: {
    /** `colourBy`: a dimension id or `rq`; defaults to the project's colour-by dimension. */
    get(projectId: string, colourBy?: string): Promise<GraphData>
  }
  search: { query(text: string, limit?: number): Promise<SearchHit[]> }
  import: { doi(doi: string): Promise<PaperSummary> }
  reader: { open(paperId: string): Promise<void> }
}

/** Push notifications from main (not request/response), exposed next to the API on window.strata. */
export interface StrataEvents {
  /** Fires for every change to the open vault, ours and external edits. Returns an unsubscribe. */
  onChange(listener: (change: VaultChange) => void): () => void
}

export type Namespace = keyof StrataApi

const flag = <T extends readonly string[]>(names: T) =>
  Object.fromEntries(names.map((n) => [n, true])) as { [K in T[number]]: true }

/** Runtime list of every method; the type forces it to match StrataApi exactly. */
export const API_METHODS: { [N in Namespace]: { [M in keyof StrataApi[N]]: true } } = {
  vault: {
    create: true,
    open: true,
    choose: true,
    recent: true,
    manifest: true,
    saveManifest: true,
  },
  settings: { get: true, set: true },
  papers: { ...flag(PAPER_COMMANDS), list: true, get: true },
  claims: { ...flag(CLAIM_COMMANDS), list: true },
  concepts: { ...flag(CONCEPT_COMMANDS), list: true },
  history: { undo: true, redo: true },
  graph: { get: true },
  search: { query: true },
  import: { doi: true },
  reader: { open: true },
}

export const channel = (ns: string, method: string) => `${ns}:${method}`
export const CHANGE_CHANNEL = 'vault:changed'
