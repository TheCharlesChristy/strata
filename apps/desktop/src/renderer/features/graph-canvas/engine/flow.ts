import type Graph from 'graphology'
import type { GraphNode } from '@strata/core'
import { animateNodes } from 'sigma/utils'
import { anchorSlot, isAnchor, type LensSpec } from '../model/lens'
import { seedPosition } from '../model/seed'
import { runLayout } from './layoutClient'
import { applyFrame, layoutJob, positionsOf, type Positions } from './scene'

const TWEEN_MS = 450
/** Full relayout vs. settling a few new nodes among fixed ones. */
const FULL = 400
const PARTIAL = 120

export interface FlowInput {
  graph: Graph
  nodes: readonly GraphNode[]
  lens: LensSpec
  /** Stored positions for this lens (possibly empty). */
  saved: Positions
  /** Nodes that no scene has placed before. */
  fresh: readonly string[]
  /** True on mount / lens or project change: every node without a stored position is placed again. */
  first: boolean
  /** All positions once the layout has settled, to be stored. */
  onSettled(positions: Positions): void
}

/**
 * Brings the scene to the lens layout: stored positions are tweened in, anchors go to their slots,
 * and whatever is left is laid out by ForceAtlas2 in the worker around the fixed nodes. Returns cancel.
 */
export function startFlow(input: FlowInput): () => void {
  const { graph, nodes, lens, saved, fresh } = input
  const isFresh = new Set(fresh)
  const slots = new Map(
    nodes.filter((n) => isAnchor(n, lens)).map((n, i) => [n.id, anchorSlot(i)] as const),
  )
  const targets: Record<string, { x: number; y: number }> = {}
  const free = new Set<string>()
  let dirty = false
  for (const n of nodes) {
    const s = saved[n.id]
    if (s) targets[n.id] = { x: s[0], y: s[1] }
    else if (input.first || isFresh.has(n.id)) {
      dirty = true
      const slot = n.kind === 'project' ? { x: 0, y: 0 } : slots.get(n.id)
      if (slot) targets[n.id] = slot
      else free.add(n.id)
    }
  }

  // Free nodes start next to their fixed neighbours' final places, so the layout only has to settle them.
  const at = (id: string) =>
    targets[id] ?? {
      x: graph.getNodeAttribute(id, 'x') as number,
      y: graph.getNodeAttribute(id, 'y') as number,
    }
  const start: typeof targets = {}
  for (const id of free) {
    const around = graph.neighbors(id).filter((m) => !free.has(m))
    if (around.length) start[id] = seedPosition(id, around.map(at))
  }
  Object.assign(targets, start)

  let stopLayout = () => {}
  const settle = () => dirty && input.onSettled(positionsOf(graph))
  const layout = () => {
    if (!free.size) return settle()
    const job = layoutJob(graph, free, free.size > nodes.length / 2 ? FULL : PARTIAL)
    stopLayout = runLayout(job, (xy) => applyFrame(graph, job.ids, xy), settle)
  }

  const moving = Object.fromEntries(
    Object.entries(targets).filter(([id, t]) => {
      const [x, y] = [
        graph.getNodeAttribute(id, 'x') as number,
        graph.getNodeAttribute(id, 'y') as number,
      ]
      return Math.abs(x - t.x) + Math.abs(y - t.y) > 0.5
    }),
  )
  if (!Object.keys(moving).length) {
    layout()
    return () => stopLayout()
  }
  const stopTween = animateNodes(
    graph,
    moving,
    { duration: TWEEN_MS, easing: 'cubicInOut' },
    layout,
  )
  return () => {
    stopTween()
    stopLayout()
  }
}
