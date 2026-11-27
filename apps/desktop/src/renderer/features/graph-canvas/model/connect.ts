import type { EvidenceType, GraphNode } from '@strata/core'

export type Connection =
  | { kind: 'rq'; paperId: string; rqId: string }
  | { kind: 'value'; paperId: string; dimensionId: string; optionId: string }
  | { kind: 'claim'; paperId: string; claimId: string }

const entityId = (n: GraphNode) => n.id.slice(n.kind.length + 1)

/** What dropping a paper on a node means; null when the pair cannot be connected. */
export function connectionFor(paper: GraphNode, target: GraphNode): Connection | null {
  if (paper.kind !== 'paper' || paper.ghost || target.ghost) return null
  const paperId = entityId(paper)
  switch (target.kind) {
    case 'rq':
      return { kind: 'rq', paperId, rqId: entityId(target) }
    case 'value':
      return target.dimensionId && target.colourKey
        ? { kind: 'value', paperId, dimensionId: target.dimensionId, optionId: target.colourKey }
        : null
    case 'claim':
      return { kind: 'claim', paperId, claimId: entityId(target) }
    default:
      return null
  }
}

export const EVIDENCE_TYPES: readonly EvidenceType[] = ['supports', 'opposes', 'qualifies']
