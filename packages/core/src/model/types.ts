/** Domain model (spec §4.2). Ids of papers, claims and concepts are their file names (citekey / slug). */

export type PaperStatus = 'to-read' | 'reading' | 'read' | 'excluded'
export type Relevance = 'high' | 'medium' | 'low'
export type EvidenceType = 'supports' | 'opposes' | 'qualifies'
export type ClaimStatus = 'consensus' | 'contested' | 'single-source'
export type DimensionType =
  'single' | 'multi' | 'text' | 'longtext' | 'number' | 'yesno' | 'quality'

export interface Project {
  id: string
  title: string
  description?: string
  deadline?: string
  criteriaMd?: string
  archived?: boolean
}

export interface ResearchQuestion {
  id: string
  projectId: string
  /** Display code such as RQ1. */
  code: string
  text: string
  kind: 'question' | 'objective'
  order: number
}

/** A choice of a dimension, with its codebook fields (spec H-4). */
export interface DimensionOption {
  id: string
  label: string
  colour?: string
  definition?: string
  includeRule?: string
  examplePaperId?: string
}

export interface Dimension {
  id: string
  projectId: string
  name: string
  description?: string
  type: DimensionType
  options: DimensionOption[]
  order: number
  colourByDefault?: boolean
}

export interface Evidence {
  quote?: string
  page?: number
  highlightId?: string
}

export interface RqLink {
  rq: string
  relevance: Relevance
}

/** A paper's coded value for one dimension: an option id for choices, otherwise the literal value. */
export interface DimensionValue extends Evidence {
  value: string | number | boolean
  /** Set when the value came from an AI suggestion the user accepted. */
  source?: 'ai'
}

/**
 * A dimension value suggested by AI (Strata's own Claude calls, or Claude through the MCP
 * connector). Stored on the paper until the user accepts or dismisses it; never a value by itself.
 */
export interface AiSuggestion {
  projectId: string
  dimensionId: string
  /** Option id for choice dimensions, otherwise the literal value. */
  value: string | number | boolean
  /** Human-readable value (option label, or the value itself). */
  label: string
  /** Short passage from the paper that supports the value. */
  quote: string
  page?: number
  /** One sentence on why this value fits. */
  reason: string
  /** Who suggested it, e.g. a model id or "Claude (connector)". */
  model: string
  createdAt: string
}

/** An AI-written summary of a paper; kept apart from the user's own notes and never merged in. */
export interface AiSummary {
  text: string
  model: string
  createdAt: string
}

export interface TriageDecision {
  decision: 'include' | 'exclude' | 'maybe'
  reason?: string
  decidedAt: string
}

/** Everything about a paper that belongs to one project; reading status is per project. */
export interface PaperProjectData {
  status: PaperStatus
  excludedReason?: string
  archived?: boolean
  triage?: TriageDecision
  rqs: RqLink[]
  /** Dimension id -> values (one entry for single choice). */
  values: Record<string, DimensionValue[]>
}

export interface Author {
  family: string
  given?: string
}

export interface Paper {
  /** The citekey; never changes after creation. */
  id: string
  title: string
  authors: Author[]
  year?: number
  venue?: string
  type?: string
  doi?: string
  arxivId?: string
  openalexId?: string
  url?: string
  abstract?: string
  addedAt: string
  /** Ids of papers in the library this one cites (filled from OpenAlex). */
  cites?: string[]
  /** Per-project data, keyed by project id. */
  projects: Record<string, PaperProjectData>
  /** AI-written summary, if one was generated; separate from `notes`. */
  aiSummary?: AiSummary
  /** AI-suggested dimension values waiting for the user to accept or dismiss them. */
  aiSuggestions?: AiSuggestion[]
  /** Free-form markdown notes (the file body). */
  notes: string
}

export interface EvidenceLink extends Evidence {
  paper: string
  type: EvidenceType
}

export interface Claim {
  /** The slug; never changes after creation. */
  id: string
  projectId: string
  text: string
  rqIds: string[]
  createdFrom: 'highlight' | 'note' | 'manual' | 'ai'
  createdAt: string
  archived?: boolean
  evidence: EvidenceLink[]
  /** Free-form markdown discussion (the file body). */
  discussion: string
}

export interface Concept {
  id: string
  projectId: string
  title: string
  colour?: string
  createdAt: string
  archived?: boolean
  /** Markdown with [[wikilinks]] to other nodes by id. */
  body: string
}

/** A note tied to a place in a paper (reader selections). */
export interface Note extends Evidence {
  paperId: string
  body: string
  createdAt: string
  updatedAt: string
}

export interface Highlight {
  id: string
  paperId: string
  page: number
  rects: { x: number; y: number; w: number; h: number }[]
  colour: string
  meaning: 'note' | 'supports' | 'opposes' | 'method' | 'custom'
  /** The highlighted quote. */
  text: string
  /** The reader's own comment (meaning `note`). */
  note?: string
}

export type EdgeKind =
  | 'informs'
  | 'value'
  | 'supports'
  | 'opposes'
  | 'qualifies'
  | 'answers'
  | 'cites'
  | 'link'
  | 'contains'
  | 'option'

export interface Edge {
  source: string
  target: string
  kind: EdgeKind
  relevance?: Relevance
  status: 'confirmed' | 'suggested'
  evidence?: Evidence
}

export interface SearchLog {
  id: string
  projectId: string
  source: string
  query: string
  runAt: string
  hits: number
  imported: number
}

export interface SavedView {
  id: string
  projectId: string
  name: string
  lens: string
  filters: Record<string, unknown>
  camera?: { x: number; y: number; zoom: number }
}
