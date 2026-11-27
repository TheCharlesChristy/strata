import type Sigma from 'sigma'
import type { Edge, GraphNode, PaperStatus } from '@strata/core'
import { collapseRatio } from '../model/cluster'
import { ACCENT, ACCENT_SOFT, AI, MUTED, INK, NEUTRAL, SURFACE, withAlpha } from '../model/palette'
import { visualOf, type Visual } from '../model/visual'
import { paintRegions } from './regions'

/** Screen-space rectangle of a drawn node (centre + size); the hit-test source of truth. */
export interface Box {
  id: string
  x: number
  y: number
  w: number
  h: number
}

export interface Drag {
  from: string
  x: number
  y: number
  over: string | null
}

/** Everything the overlay needs; the React layer replaces fields when props or stores change. */
export interface PaintView {
  byId: ReadonlyMap<string, GraphNode>
  /** Draw order: back to front. */
  nodes: readonly GraphNode[]
  edges: readonly Edge[]
  colours: ReadonlyMap<string, string>
  selected: ReadonlySet<string>
  /** Selected nodes and their neighbours; null when nothing is selected. */
  related: ReadonlySet<string> | null
  hovered: string | null
  status: PaperStatus | null
  /** "Show all links" is on; otherwise only the hovered or selected node's lines are drawn. */
  allLinks: boolean
  /** The lens shows its lines at rest (citations). */
  linksAtRest: boolean
  anchors: ReadonlySet<string>
  /** Anchor -> every paper attached to it (a paper can be in several), drawn as tinted areas. */
  regions: ReadonlyMap<string, readonly string[]>
  clusters: ReadonlyMap<string | null, readonly string[]>
  paperCount: number
  drag: Drag | null
  /** Valid drop targets while dragging a paper. */
  targets: ReadonlySet<string>
  /** Drop targets the dragged paper is already connected to. */
  linked: ReadonlySet<string>
  /** Set by paint: whether neighbourhoods are currently collapsed into bubbles. */
  collapsed: boolean
}

export const NONE_CLUSTER = 'cluster:none'
const FONT = '12px Inter, system-ui, sans-serif'
const BOLD = '600 12px Inter, system-ui, sans-serif'
const FADED = 0.16
const FILTERED = 0.25

const widths = new Map<string, number>()
function textWidth(ctx: CanvasRenderingContext2D, text: string): number {
  const key = ctx.font + text
  let w = widths.get(key)
  if (w === undefined) {
    w = ctx.measureText(text).width
    if (widths.size > 5000) widths.clear()
    widths.set(key, w)
  }
  return w
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const short = (n: GraphNode) => (n.kind === 'rq' ? (n.label.split(':')[0] ?? n.label) : n.label)

function shapePath(
  ctx: CanvasRenderingContext2D,
  shape: Visual['shape'],
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const [l, r, t, b] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2]
  ctx.beginPath()
  switch (shape) {
    case 'circle':
      ctx.arc(x, y, w / 2, 0, Math.PI * 2)
      break
    case 'diamond':
      ctx.moveTo(x, t)
      ctx.lineTo(r, y)
      ctx.lineTo(x, b)
      ctx.lineTo(l, y)
      break
    case 'tag': // pointed left end, like a price tag
      ctx.moveTo(l + h / 2.2, t)
      ctx.lineTo(r, t)
      ctx.lineTo(r, b)
      ctx.lineTo(l + h / 2.2, b)
      ctx.lineTo(l, y)
      break
    case 'note': // folded top-right corner
      ctx.moveTo(l, t)
      ctx.lineTo(r - 9, t)
      ctx.lineTo(r, t + 9)
      ctx.lineTo(r, b)
      ctx.lineTo(l, b)
      break
    default:
      ctx.roundRect(l, t, w, h, h / 2)
  }
  ctx.closePath()
}

function drawShape(
  ctx: CanvasRenderingContext2D,
  v: Visual,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  shapePath(ctx, v.shape, x, y, w, h)
  ctx.fillStyle = v.fill
  ctx.fill()
  ctx.lineWidth = v.strokeWidth
  ctx.strokeStyle = v.stroke
  ctx.setLineDash(v.dash ? [4, 3] : [])
  ctx.stroke()
  ctx.setLineDash([])
}

export function paint(
  canvas: HTMLCanvasElement,
  sigma: Sigma,
  view: PaintView,
): { boxes: Box[]; collapsed: boolean } {
  const { width, height } = sigma.getDimensions()
  const dpr = window.devicePixelRatio || 1
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.textBaseline = 'middle'

  const graph = sigma.getGraph()
  const ratio = sigma.getCamera().ratio
  const collapsed =
    view.clusters.size > 0 && ratio > collapseRatio(view.paperCount, Math.min(width, height))
  const scale = Math.min(1.4, Math.max(0.8, ratio ** -0.3))
  const at = new Map<string, { x: number; y: number }>()
  const pos = (id: string) => {
    let p = at.get(id)
    if (!p && graph.hasNode(id)) {
      p = sigma.graphToViewport({
        x: graph.getNodeAttribute(id, 'x') as number,
        y: graph.getNodeAttribute(id, 'y') as number,
      })
      at.set(id, p)
    }
    return p
  }
  const alphaOf = (n: GraphNode) => {
    let a = view.related && !view.related.has(n.id) ? FADED : 1
    if (view.status && n.kind === 'paper' && n.status !== view.status) a = Math.min(a, FILTERED)
    return a
  }
  const onScreen = (p: { x: number; y: number }, m = 60) =>
    p.x > -m && p.y > -m && p.x < width + m && p.y < height + m

  // Suggested (dashed) edges are drawn here; sigma draws the solid ones.
  ctx.setLineDash([5, 4])
  ctx.lineWidth = 1.2
  ctx.strokeStyle = withAlpha(AI, view.related ? 0.2 : 0.7)
  ctx.beginPath()
  const focus = (id: string) => view.selected.has(id) || view.hovered === id
  for (const e of view.edges) {
    if (e.status !== 'suggested') continue
    if (!view.allLinks && !focus(e.source) && !focus(e.target)) continue
    const [a, b] = [pos(e.source), pos(e.target)]
    if (!a || !b) continue
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
  }
  ctx.stroke()
  ctx.setLineDash([])

  if (!collapsed)
    paintRegions(ctx, view.regions, view.byId, view.colours, pos, (id) =>
      Boolean(view.related && !view.related.has(id)),
    )

  const boxes: Box[] = []
  // Paper labels only when few papers are on screen, otherwise they pile up.
  let visiblePapers = 0
  for (const n of view.nodes) {
    const p = n.kind === 'paper' ? pos(n.id) : undefined
    if (p && onScreen(p)) visiblePapers++
  }
  const labelAll = !collapsed && visiblePapers <= 12
  const drawNode = (n: GraphNode) => {
    const p = pos(n.id)
    if (!p || !onScreen(p)) return
    const bubble = collapsed && view.anchors.has(n.id)
    if (collapsed && n.kind === 'paper') return
    const v = visualOf(n, view.colours)
    const alpha = alphaOf(n)
    const chosen = view.selected.has(n.id)
    const lit = chosen || view.hovered === n.id || view.drag?.over === n.id
    ctx.globalAlpha = alpha
    ctx.font = v.shape === 'pill' || v.shape === 'tag' || bubble ? BOLD : FONT
    if (lit) {
      ctx.shadowColor = ACCENT
      ctx.shadowBlur = chosen ? 10 : 6
    }

    if (bubble) {
      const count = view.clusters.get(n.id)?.length ?? 0
      const r = (18 + 5 * Math.sqrt(count)) * scale
      drawShape(
        ctx,
        { ...v, shape: 'circle', fill: ACCENT_SOFT, stroke: ACCENT, dash: false, strokeWidth: 2 },
        p.x,
        p.y,
        2 * r,
        2 * r,
      )
      ctx.shadowBlur = 0
      ctx.fillStyle = INK
      ctx.textAlign = 'center'
      ctx.fillText(clip(short(n), 14), p.x, p.y - 7)
      ctx.font = FONT
      ctx.fillStyle = MUTED
      ctx.fillText(`${count} paper${count === 1 ? '' : 's'}`, p.x, p.y + 8)
      boxes.push({ id: n.id, x: p.x, y: p.y, w: 2 * r, h: 2 * r })
    } else if (v.labelOutside) {
      const r = v.radius * scale
      drawShape(ctx, v, p.x, p.y, 2 * r, 2 * r)
      ctx.shadowBlur = 0
      boxes.push({ id: n.id, x: p.x, y: p.y, w: 2 * r + 6, h: 2 * r + 6 })
      if (n.kind !== 'paper' || labelAll || lit) {
        ctx.fillStyle = v.textColour
        ctx.textAlign = 'left'
        ctx.fillText(clip(n.label, n.kind === 'paper' ? 34 : 24), p.x + r + 6, p.y)
      }
    } else {
      const label = clip(n.label, n.kind === 'claim' ? 32 : 34)
      const w = textWidth(ctx, label) + 28 + (v.shape === 'tag' ? 10 : 0)
      const h = v.radius * 2 * scale
      drawShape(ctx, v, p.x, p.y, w, h)
      ctx.shadowBlur = 0
      ctx.fillStyle = v.textColour
      ctx.textAlign = 'center'
      ctx.fillText(label, p.x + (v.shape === 'tag' ? 5 : 0), p.y)
      boxes.push({ id: n.id, x: p.x, y: p.y, w, h })
    }
    ctx.shadowBlur = 0
    ctx.globalAlpha = 1
  }
  for (const n of view.nodes) if (!picked(view, n.id)) drawNode(n)
  for (const n of view.nodes) if (picked(view, n.id)) drawNode(n)

  if (collapsed && view.clusters.has(null)) {
    const members = view.clusters.get(null)!.flatMap((id) => pos(id) ?? [])
    if (members.length) {
      const cx = members.reduce((s, m) => s + m.x, 0) / members.length
      const cy = members.reduce((s, m) => s + m.y, 0) / members.length
      const r = (18 + 5 * Math.sqrt(members.length)) * scale
      drawShape(
        ctx,
        {
          shape: 'circle',
          fill: SURFACE,
          stroke: NEUTRAL,
          strokeWidth: 1.5,
          dash: true,
          textColour: INK,
          labelOutside: false,
          radius: r,
        },
        cx,
        cy,
        2 * r,
        2 * r,
      )
      ctx.fillStyle = MUTED
      ctx.font = FONT
      ctx.textAlign = 'center'
      ctx.fillText('Unsorted', cx, cy - 7)
      ctx.fillText(`${members.length} papers`, cx, cy + 8)
      boxes.push({ id: NONE_CLUSTER, x: cx, y: cy, w: 2 * r, h: 2 * r })
    }
  }

  if (view.drag) paintDrag(ctx, view, boxes, pos(view.drag.from))
  return { boxes, collapsed }
}

const picked = (view: PaintView, id: string) => view.selected.has(id) || view.hovered === id

function paintDrag(
  ctx: CanvasRenderingContext2D,
  view: PaintView,
  boxes: readonly Box[],
  from: { x: number; y: number } | undefined,
) {
  const d = view.drag!
  ctx.lineWidth = 1.5
  ctx.strokeStyle = ACCENT
  for (const b of boxes) {
    if (!view.targets.has(b.id)) continue
    ctx.strokeStyle = view.linked.has(b.id) ? MUTED : ACCENT
    ctx.setLineDash(d.over === b.id ? [] : [4, 3])
    ctx.lineWidth = d.over === b.id ? 3 : 1.5
    ctx.strokeRect(b.x - b.w / 2 - 4, b.y - b.h / 2 - 4, b.w + 8, b.h + 8)
  }
  ctx.strokeStyle = ACCENT
  ctx.setLineDash([5, 4])
  if (from) {
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(d.x, d.y)
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.fillStyle = withAlpha(ACCENT, 0.85)
  ctx.beginPath()
  ctx.arc(d.x, d.y, 7, 0, Math.PI * 2)
  ctx.fill()
}

/** Topmost box under a screen point (boxes are in draw order). */
export function hitTest(boxes: readonly Box[], x: number, y: number): string | null {
  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i]!
    if (Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2) return b.id
  }
  return null
}
