import Graph from 'graphology'
import type { GraphData } from '@strata/core'
import { edgeWeight, type LensSpec } from '../model/lens'
import { seedPosition, type Point } from '../model/seed'
import type { LayoutJob } from './layoutCore'

export type Positions = Record<string, [number, number]>

/** Nodes are never drawn by sigma (the overlay draws them); sigma only needs positions, edges and the camera. */
export const newScene = (): Graph => new Graph({ type: 'undirected', multi: false })

/** Positions of the previous scene, so a lens switch starts from where nodes were. */
let carried = new Map<string, Point>()
export const carryOver = (graph: Graph): void => {
  carried = new Map()
  graph.forEachNode((id, a) => carried.set(id, { x: a.x as number, y: a.y as number }))
}

/**
 * Makes the scene match `data`: existing nodes keep their place, new nodes are seeded next to their
 * neighbours. Returns the ids of the new nodes (those with no position from any earlier scene).
 */
export function syncScene(graph: Graph, data: GraphData, lens: LensSpec): string[] {
  const ids = new Set(data.nodes.map((n) => n.id))
  graph.forEachNode((id) => ids.has(id) || graph.dropNode(id))

  const placed = (id: string): Point | undefined =>
    graph.hasNode(id)
      ? {
          x: graph.getNodeAttribute(id, 'x') as number,
          y: graph.getNodeAttribute(id, 'y') as number,
        }
      : undefined
  const fresh: string[] = []
  for (const n of data.nodes) {
    if (graph.hasNode(n.id)) continue
    const known = carried.get(n.id)
    if (known) graph.addNode(n.id, { ...known, size: 1, hidden: true })
    else fresh.push(n.id)
  }
  carried = new Map()
  const neighbours = new Map<string, string[]>()
  for (const e of data.edges) {
    neighbours.set(e.source, [...(neighbours.get(e.source) ?? []), e.target])
    neighbours.set(e.target, [...(neighbours.get(e.target) ?? []), e.source])
  }
  // Seed in passes so a new claim next to a new paper lands near the paper's neighbours too.
  let waiting = fresh
  for (let pass = 0; pass < 3 && waiting.length; pass++) {
    waiting = waiting.filter((id) => {
      const around = (neighbours.get(id) ?? []).flatMap((m) => placed(m) ?? [])
      if (!around.length && pass < 2) return true
      graph.addNode(id, { ...seedPosition(id, around), size: 1, hidden: true })
      return false
    })
  }

  graph.clearEdges()
  for (const e of data.edges) {
    if (e.source === e.target || !graph.hasNode(e.source) || !graph.hasNode(e.target)) continue
    if (!graph.hasEdge(e.source, e.target))
      graph.addEdge(e.source, e.target, {
        size: 1,
        kind: e.kind,
        suggested: e.status === 'suggested',
        weight: edgeWeight(e.kind, lens),
      })
  }
  return fresh
}

export function positionsOf(graph: Graph): Positions {
  const out: Positions = {}
  graph.forEachNode((id, a) => {
    if (!id.startsWith('ghost:')) out[id] = [round(a.x as number), round(a.y as number)]
  })
  return out
}
const round = (v: number) => Math.round(v * 100) / 100

/** Flattens the scene for the layout worker; nodes outside `free` do not move. */
export function layoutJob(graph: Graph, free: ReadonlySet<string>, iterations: number): LayoutJob {
  const ids = graph.nodes()
  const index = new Map(ids.map((id, i) => [id, i]))
  const xy = new Float32Array(ids.length * 2)
  ids.forEach((id, i) => {
    xy[2 * i] = graph.getNodeAttribute(id, 'x') as number
    xy[2 * i + 1] = graph.getNodeAttribute(id, 'y') as number
  })
  const edges: LayoutJob['edges'] = []
  graph.forEachEdge((_, a, s, t) =>
    edges.push([index.get(s)!, index.get(t)!, (a.weight as number) ?? 1]),
  )
  return { ids, xy, fixed: ids.map((id) => !free.has(id)), edges, iterations }
}

/** Writes worker output back to the scene (only nodes that were free can have moved). */
export function applyFrame(graph: Graph, ids: readonly string[], xy: Float32Array): void {
  const at = new Map(ids.map((id, i) => [id, i]))
  graph.updateEachNodeAttributes((id, a) => {
    const i = at.get(id)
    return i === undefined ? a : { ...a, x: xy[2 * i]!, y: xy[2 * i + 1]! }
  })
}
