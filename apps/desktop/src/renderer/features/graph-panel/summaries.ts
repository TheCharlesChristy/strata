import type { Dimension, Edge, EdgeKind, GraphData, GraphNode } from '@strata/core'

/** A node on the other end of an edge that touches the selected node. */
export interface Link {
  node: GraphNode
  edge: Edge
}

/** Entity id of a node (`paper:smith2020` -> `smith2020`). */
export const entityId = (n: GraphNode): string => n.id.slice(n.kind.length + 1)

/** A paper that is in the library and past triage (ghosts and inbox papers do not count). */
export const isLibraryPaper = (n: GraphNode): boolean => n.kind === 'paper' && !n.ghost && !n.inbox

/** Edges touching `id` (either direction), with the node at the other end. */
export function links(graph: GraphData, id: string, kinds?: readonly EdgeKind[]): Link[] {
  const out: Link[] = []
  for (const edge of graph.edges) {
    if ((kinds && !kinds.includes(edge.kind)) || (edge.source !== id && edge.target !== id))
      continue
    const other = edge.source === id ? edge.target : edge.source
    const node = graph.nodes.find((n) => n.id === other)
    if (node) out.push({ node, edge })
  }
  return out
}

export const byLabel = (a: GraphNode, b: GraphNode): number => a.label.localeCompare(b.label)

export interface StatusCounts {
  read: number
  reading: number
  'to-read': number
}

export function statusCounts(papers: readonly GraphNode[]): StatusCounts {
  const counts: StatusCounts = { read: 0, reading: 0, 'to-read': 0 }
  for (const p of papers) if (p.status && p.status !== 'excluded') counts[p.status]++
  return counts
}

/** The dimension shown as "methodology mix": the colour-by default, else the first choice dimension. */
export const mixDimension = (dims: readonly Dimension[]): Dimension | undefined => {
  const choice = dims.filter((d) => d.type === 'single' || d.type === 'multi')
  return choice.find((d) => d.colourByDefault) ?? choice[0]
}

/** How many of `papers` carry each option of `dimension` (options nobody has are left out). */
export function valueMix(graph: GraphData, papers: readonly GraphNode[], dimension: Dimension) {
  const ids = new Set(papers.map((p) => p.id))
  return dimension.options
    .map((option) => ({
      option,
      count: links(graph, `value:${dimension.id}:${option.id}`, ['value']).filter((l) =>
        ids.has(l.node.id),
      ).length,
    }))
    .filter((m) => m.count > 0)
}

/** Library papers without a value in any dimension. */
export function uncodedPapers(graph: GraphData): GraphNode[] {
  const coded = new Set(graph.edges.filter((e) => e.kind === 'value').map((e) => e.source))
  return graph.nodes.filter((n) => isLibraryPaper(n) && !coded.has(n.id)).sort(byLabel)
}
