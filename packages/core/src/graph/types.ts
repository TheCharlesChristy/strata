import type { ClaimStatus, Edge, PaperStatus } from '../model/types'

export type NodeKind = 'project' | 'rq' | 'paper' | 'dimension' | 'value' | 'claim' | 'concept'

/** What the renderer needs to draw one node. */
export interface GraphNode {
  /** `<kind>:<entity id>`; values are `value:<dimensionId>:<optionId>`, ghosts `ghost:<id>`. */
  id: string
  kind: NodeKind
  label: string
  status?: PaperStatus
  /** Option id or RQ id the node is coloured by; the renderer maps keys to palette colours. */
  colourKey?: string
  /** Number of edges touching the node. */
  degree: number
  /** Suggested but not in the library: drawn dashed. */
  ghost: boolean
  year?: number
  /** Paper waiting for triage. */
  inbox?: boolean
  /** RQ with too few papers (drawn dashed orange). */
  thin?: boolean
  claimStatus?: ClaimStatus
  /** Value and dimension-hub nodes: the dimension they belong to. */
  dimensionId?: string
}

export interface GraphData {
  nodes: GraphNode[]
  edges: Edge[]
}

/** A paper suggested from citations (expand node); lives in a cache, not in the vault. */
export interface GhostPaper {
  id: string
  title: string
  year?: number
  reason: string
  /** Library paper ids it cites or is cited by. */
  links: string[]
}
