import type { GraphNode } from '@strata/core'
import { CATEGORICAL, GOOD, MUTED, WARN, withAlpha } from '../model/palette'

export interface Point {
  x: number
  y: number
}

/** Convex hull (Andrew's monotone chain), counter-clockwise, without repeating the first point. */
export function convexHull(points: readonly Point[]): Point[] {
  const p = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  if (p.length < 3) return p
  const cross = (o: Point, a: Point, b: Point) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const half = (list: Point[]) => {
    const out: Point[] = []
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2]!, out[out.length - 1]!, q) <= 0) out.pop()
      out.push(q)
    }
    out.pop()
    return out
  }
  return [...half(p), ...half([...p].reverse())]
}

const PAD = 30
const AROUND = Array.from({ length: 12 }, (_, i) => [
  Math.cos((i * Math.PI) / 6),
  Math.sin((i * Math.PI) / 6),
])

/** The padded outline of a group: the hull of a small circle around every member. */
export const regionOutline = (members: readonly Point[], pad = PAD): Point[] =>
  convexHull(
    members.flatMap((m) => AROUND.map(([cx, cy]) => ({ x: m.x + pad * cx!, y: m.y + pad * cy! }))),
  )

/** The colour a group is tinted with: RQs by order, claims by status, values by their own colour. */
export function regionColour(
  anchor: GraphNode,
  index: number,
  colours: ReadonlyMap<string, string>,
): string {
  if (anchor.kind === 'rq') return anchor.thin ? WARN : CATEGORICAL[index % CATEGORICAL.length]!
  if (anchor.kind === 'claim')
    return anchor.claimStatus === 'consensus'
      ? GOOD
      : anchor.claimStatus === 'contested'
        ? WARN
        : MUTED
  return (anchor.colourKey && colours.get(anchor.colourKey)) || MUTED
}

/**
 * Soft tinted areas behind each anchor and its papers, so a group reads as a place on the canvas
 * instead of a fan of lines. A paper in two groups sits where their areas overlap. Thin RQs get a
 * dashed edge so gaps stand out.
 */
export function paintRegions(
  ctx: CanvasRenderingContext2D,
  regions: ReadonlyMap<string, readonly string[]>,
  byId: ReadonlyMap<string, GraphNode>,
  colours: ReadonlyMap<string, string>,
  pos: (id: string) => Point | undefined,
  faded: (id: string) => boolean,
): void {
  let index = 0
  for (const [anchorId, members] of regions) {
    const anchor = byId.get(anchorId)
    const at = pos(anchorId)
    const i = index++
    if (!anchor || !at) continue
    const outline = regionOutline([at, ...members.flatMap((id) => pos(id) ?? [])])
    if (outline.length < 3) continue
    const colour = regionColour(anchor, i, colours)
    const dim = faded(anchorId) ? 0.35 : 1
    ctx.beginPath()
    // Smooth the hull: curve through each corner, ending at the midpoints of its sides.
    const mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
    const start = mid(outline[outline.length - 1]!, outline[0]!)
    ctx.moveTo(start.x, start.y)
    outline.forEach((corner, k) => {
      const m = mid(corner, outline[(k + 1) % outline.length]!)
      ctx.quadraticCurveTo(corner.x, corner.y, m.x, m.y)
    })
    ctx.closePath()
    ctx.fillStyle = withAlpha(colour, 0.08 * dim)
    ctx.fill()
    ctx.lineWidth = 1.2
    ctx.strokeStyle = withAlpha(colour, 0.35 * dim)
    ctx.setLineDash(anchor.thin ? [5, 4] : [])
    ctx.stroke()
    ctx.setLineDash([])
  }
}
