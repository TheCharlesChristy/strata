/**
 * The single contract between renderer and main. One namespace per feature.
 * Main implements each namespace in src/main/features/<name>/; preload exposes
 * the result as window.strata. Add methods here first; the compiler then
 * points at everything that must follow.
 */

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
  status: 'read' | 'reading' | 'to-read'
}

export interface GraphData {
  nodes: { id: string; kind: string; label: string }[]
  edges: { source: string; target: string; kind: string }[]
}

export interface StrataApi {
  vault: {
    /** Creates `<parent>/<name>` as a new vault and opens it. */
    create(input: { parent: string; name: string }): Promise<VaultInfo>
    open(path: string): Promise<VaultInfo>
    /** Native folder picker; null when cancelled. */
    choose(): Promise<string | null>
    recent(): Promise<VaultInfo[]>
  }
  settings: {
    get(): Promise<Settings>
    set(patch: Partial<Settings>): Promise<Settings>
  }
  papers: { list(): Promise<PaperSummary[]> }
  graph: { get(): Promise<GraphData> }
  import: { doi(doi: string): Promise<PaperSummary> }
  reader: { open(paperId: string): Promise<void> }
}

export type Namespace = keyof StrataApi

/** Runtime list of every method; the type forces it to match StrataApi exactly. */
export const API_METHODS: { [N in Namespace]: { [M in keyof StrataApi[N]]: true } } = {
  vault: { create: true, open: true, choose: true, recent: true },
  settings: { get: true, set: true },
  papers: { list: true },
  graph: { get: true },
  import: { doi: true },
  reader: { open: true },
}

export const channel = (ns: string, method: string) => `${ns}:${method}`
