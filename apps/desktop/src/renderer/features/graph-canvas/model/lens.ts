import { nid, type Dimension, type GraphData, type GraphNode } from '@strata/core'

/** The graph's own lenses; Table and Matrix register theirs elsewhere. */
export type LensSpec = { kind: 'rq' } | { kind: 'dimension'; dimensionId: string | null }

export const lensKey = (l: LensSpec): string =>
  l.kind === 'rq' ? 'rq' : `dim:${l.dimensionId ?? ''}`

/** The dimension a By-dimension lens groups by: the colour-by dimension if it is a choice, else the first choice. */
export function groupingDimension(
  dimensions: readonly Dimension[],
  colourBy: string | undefined,
): string | null {
  const choices = dimensions.filter((d) => d.type === 'single' || d.type === 'multi')
  const pick =
    choices.find((d) => d.id === colourBy) ?? choices.find((d) => d.colourByDefault) ?? choices[0]
  return pick?.id ?? null
}

/** Anchors are fixed in the layout: papers settle around the RQs (or the values of the grouping dimension). */
export const isAnchor = (n: GraphNode, lens: LensSpec): boolean =>
  lens.kind === 'rq' ? n.kind === 'rq' : n.kind === 'value' && n.dimensionId === lens.dimensionId

/** Edge kind that attaches a paper to its anchor in the lens. */
export const anchorEdgeKind = (lens: LensSpec): 'informs' | 'value' =>
  lens.kind === 'rq' ? 'informs' : 'value'

const SPACING = 1000
const PER_RING = 6

/** Slot of the i-th anchor on rings around the origin; independent of the anchor count so slots never move. */
export function anchorSlot(i: number): { x: number; y: number } {
  const radius = SPACING * (1 + Math.floor(i / PER_RING) * 0.6)
  const angle = i * 2.399963 // golden angle: new anchors never crowd earlier ones
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
}

const WEIGHTS: Record<string, number> = {
  contains: 0.2,
  option: 0.5,
  cites: 0.05,
  link: 0.6,
  answers: 0.5,
  supports: 0.2,
  opposes: 0.2,
  qualifies: 0.2,
}

/** Layout pull of an edge: the edge that anchors papers in this lens is strong, the other grouping weak. */
export function edgeWeight(kind: string, lens: LensSpec): number {
  if (kind === 'informs' || kind === 'value') return kind === anchorEdgeKind(lens) ? 4 : 0.1
  return WEIGHTS[kind] ?? 0.5
}

/**
 * What a lens shows. The RQ lens hides dimension and value nodes (coding stays in the side panel
 * and Ctrl+.). A dimension lens is about how papers spread over that one dimension, so it shows
 * the dimension, its values and the papers; questions, claims and concepts stay in the RQ lens.
 * Without this, every tag piles up in the middle of the graph.
 */
export function forLens(data: GraphData, lens: LensSpec): GraphData {
  const keep = (n: GraphNode): boolean => {
    if (lens.kind === 'rq') return n.kind !== 'value' && n.kind !== 'dimension'
    if (n.kind === 'value') return n.dimensionId === lens.dimensionId
    if (n.kind === 'dimension') return n.id === nid.dimension(lens.dimensionId ?? '')
    return n.kind === 'paper' || n.kind === 'project'
  }
  const nodes = data.nodes.filter(keep)
  if (nodes.length === data.nodes.length) return data
  const ids = new Set(nodes.map((n) => n.id))
  return { ...data, nodes, edges: data.edges.filter((e) => ids.has(e.source) && ids.has(e.target)) }
}
