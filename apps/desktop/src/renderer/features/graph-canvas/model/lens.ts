import type { Dimension, GraphData, GraphNode } from '@strata/core'

/**
 * The graph's own lenses, each answering one question with at most three kinds of node
 * (Table and Matrix register theirs elsewhere):
 * - rq: which papers inform which research question?
 * - argument: what does the literature claim, and how well supported is it?
 * - dimension: how do papers spread over one dimension?
 * - citations: which papers are foundational?
 */
export type LensSpec =
  | { kind: 'rq' }
  | { kind: 'argument' }
  | { kind: 'citations' }
  | { kind: 'dimension'; dimensionId: string | null }

export const lensKey = (l: LensSpec): string =>
  l.kind === 'dimension' ? `dim:${l.dimensionId ?? ''}` : l.kind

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

/** Anchors are fixed in the layout: papers settle around the RQs, claims or the grouping dimension's values. */
export function isAnchor(n: GraphNode, lens: LensSpec): boolean {
  switch (lens.kind) {
    case 'rq':
      return n.kind === 'rq'
    case 'argument':
      return n.kind === 'claim'
    case 'dimension':
      return n.kind === 'value' && n.dimensionId === lens.dimensionId
    case 'citations':
      return false
  }
}

const EVIDENCE = ['supports', 'opposes', 'qualifies'] as const

/** Edge kinds that attach a paper to its anchor in the lens (they also define its regions). */
export function anchorEdgeKinds(lens: LensSpec): readonly string[] {
  switch (lens.kind) {
    case 'rq':
      return ['informs']
    case 'argument':
      return EVIDENCE
    case 'dimension':
      return ['value']
    case 'citations':
      return []
  }
}

/** Edge kinds a lens draws at all; everything else is left out of its view. */
const LENS_EDGES: Record<LensSpec['kind'], readonly string[]> = {
  rq: ['informs'],
  argument: [...EVIDENCE, 'link'],
  dimension: ['value'],
  citations: ['cites'],
}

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

/** Layout pull of an edge: the edges that anchor papers in this lens are strong, the rest weak. */
export function edgeWeight(kind: string, lens: LensSpec): number {
  if (anchorEdgeKinds(lens).includes(kind)) return 4
  if (lens.kind === 'citations' && kind === 'cites') return 1
  if (kind === 'informs' || kind === 'value') return 0.1
  return WEIGHTS[kind] ?? 0.5
}

/**
 * What a lens shows: its node kinds and edge kinds only. The project node is never drawn (it links
 * to everything, so it says nothing), and inbox papers wait in the tray until they are triaged.
 * The argument lens shows only papers that are evidence for a claim.
 */
export function forLens(data: GraphData, lens: LensSpec): GraphData {
  const edgeKinds = new Set(LENS_EDGES[lens.kind])
  const edges = data.edges.filter((e) => edgeKinds.has(e.kind))
  const evidence = new Set(
    lens.kind === 'argument'
      ? edges.filter((e) => EVIDENCE.includes(e.kind as never)).flatMap((e) => [e.source, e.target])
      : [],
  )
  const keep = (n: GraphNode): boolean => {
    if (n.kind === 'paper') {
      if (n.inbox && !n.ghost) return false
      return lens.kind !== 'argument' || evidence.has(n.id)
    }
    switch (lens.kind) {
      case 'rq':
        return n.kind === 'rq'
      case 'argument':
        return n.kind === 'claim' || n.kind === 'concept'
      case 'dimension':
        return n.kind === 'value' && n.dimensionId === lens.dimensionId
      case 'citations':
        return false
    }
  }
  let nodes = data.nodes.filter(keep)
  const ids = new Set(nodes.map((n) => n.id))
  const kept = edges.filter((e) => ids.has(e.source) && ids.has(e.target))
  if (lens.kind === 'citations') {
    // Size = how often papers in this project cite it, so foundational papers stand out.
    const cited = new Map<string, number>()
    for (const e of kept) cited.set(e.target, (cited.get(e.target) ?? 0) + 1)
    nodes = nodes.map((n) => ({ ...n, degree: cited.get(n.id) ?? 0 }))
  }
  return { ...data, nodes, edges: kept }
}

/** Lenses whose lines are the point (citations) show them at rest; others only on hover or selection. */
export const linksAtRest = (lens: LensSpec): boolean => lens.kind === 'citations'
