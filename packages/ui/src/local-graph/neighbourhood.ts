import type { Edge, GraphData, GraphNode } from '@strata/core'

export interface Neighbourhood {
  centre: GraphNode
  /** Neighbours of the centre, grouped by kind, at most `max` of them. */
  nodes: GraphNode[]
  /** Edges between the centre and the shown neighbours. */
  edges: Edge[]
  /** Neighbours left out because of `max`. */
  hidden: number
}

/** The 1-step neighbourhood of a node, or null when the node is not in the graph. */
export function neighbourhood(data: GraphData, centreId: string, max = 24): Neighbourhood | null {
  const centre = data.nodes.find((n) => n.id === centreId)
  if (!centre) return null
  const touching = data.edges.filter((e) => e.source === centreId || e.target === centreId)
  const other = (e: Edge) => (e.source === centreId ? e.target : e.source)
  const ids = new Set(touching.map(other))
  ids.delete(centreId)
  const all = data.nodes
    .filter((n) => ids.has(n.id))
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.label.localeCompare(b.label))
  const nodes = all.slice(0, max)
  const shown = new Set(nodes.map((n) => n.id))
  return {
    centre,
    nodes,
    edges: touching.filter((e) => shown.has(other(e))),
    hidden: all.length - nodes.length,
  }
}

/** Evenly spaced points on an ellipse around (0, 0), the first at the top. */
export function ringLayout(count: number, rx: number, ry: number): { x: number; y: number }[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * 2 * Math.PI - Math.PI / 2
    return { x: Math.cos(a) * rx, y: Math.sin(a) * ry }
  })
}
