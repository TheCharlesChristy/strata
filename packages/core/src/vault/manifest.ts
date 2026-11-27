import type { Dimension, Project, ResearchQuestion, SavedView, SearchLog } from '../model/types'

/** Name of the manifest at the vault root (spec §4.1). */
export const VAULT_FILE = 'strata.json'

/** Folders created inside a new vault. */
export const VAULT_DIRS = [
  'papers',
  'claims',
  'concepts',
  'journal',
  'attachments',
  'highlights',
  '.strata',
] as const

export interface VaultSettings {
  /** Project shown when the vault opens. */
  activeProjectId?: string
}

/** strata.json: one library holding several projects with their RQs and dimensions (spec §4.1). */
export interface VaultManifest {
  version: 1
  name: string
  createdAt: string
  projects: Project[]
  researchQuestions: ResearchQuestion[]
  dimensions: Dimension[]
  savedViews: SavedView[]
  searchLogs: SearchLog[]
  settings: VaultSettings
}

export function createManifest(name: string, now: Date): VaultManifest {
  return {
    version: 1,
    name,
    createdAt: now.toISOString(),
    projects: [],
    researchQuestions: [],
    dimensions: [],
    savedViews: [],
    searchLogs: [],
    settings: {},
  }
}

/** Parses strata.json text; throws a readable Error when it is not a Strata vault manifest. */
export function parseManifest(text: string): VaultManifest {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('strata.json is not valid JSON')
  }
  const m = raw as Partial<VaultManifest> | null
  if (!m || m.version !== 1 || typeof m.name !== 'string' || typeof m.createdAt !== 'string') {
    throw new Error('Not a Strata vault (unsupported or malformed strata.json)')
  }
  return { ...createManifest(m.name, new Date(m.createdAt)), ...m, version: 1 } as VaultManifest
}

/** Returns an error message, or null when the name is usable as a folder name. */
export function validateVaultName(name: string): string | null {
  const n = name.trim()
  if (!n) return 'Give the vault a name'
  if (/[\\/:*?"<>|]/.test(n) || n === '.' || n === '..')
    return 'The name contains characters a folder cannot have'
  return null
}
