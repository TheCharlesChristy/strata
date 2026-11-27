import type { Edge, GraphNode } from '@strata/core'

/** Papers grouped by the anchor they hang on; the `null` key holds papers without one. */
export function clusterPapers(
  nodes: readonly GraphNode[],
  edges: readonly Edge[],
  anchors: ReadonlySet<string>,
  edgeKinds: readonly string[],
): Map<string | null, string[]> {
  const home = new Map<string, string>()
  for (const e of edges) {
    if (!edgeKinds.includes(e.kind)) continue
    const [paper, anchor] = anchors.has(e.target) ? [e.source, e.target] : [e.target, e.source]
    if (anchors.has(anchor) && !home.has(paper)) home.set(paper, anchor)
  }
  const out = new Map<string | null, string[]>(Array.from(anchors, (a) => [a, []]))
  for (const n of nodes) {
    if (n.kind !== 'paper' || n.ghost) continue
    const key = home.get(n.id) ?? null
    out.set(key, [...(out.get(key) ?? []), n.id])
  }
  if (!out.get(null)?.length) out.delete(null)
  return out
}

/** Pixels of screen one paper needs before neighbourhoods should collapse into bubbles. */
const PAPER_PITCH = 40

/**
 * Semantic zoom: camera ratio above which RQ neighbourhoods collapse. At ratio 1 the whole graph
 * fits the viewport, so a paper gets about `viewport / sqrt(n)` pixels; collapse once that is
 * below PAPER_PITCH (zooming in lowers the ratio and expands them again).
 */
export const collapseRatio = (paperCount: number, viewportPx: number): number =>
  viewportPx / (PAPER_PITCH * Math.sqrt(Math.max(paperCount, 1)))
