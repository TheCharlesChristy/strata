import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type Simulation,
  type SimulationNodeDatum,
} from 'd3-force'

/** A layout problem in flat form so it can cross a worker boundary cheaply. */
export interface LayoutJob {
  ids: string[]
  /** x0, y0, x1, y1, ... in `ids` order. */
  xy: Float32Array
  /** Nodes that must not move (anchors, already-placed nodes). */
  fixed: boolean[]
  /** [source index, target index, weight] */
  edges: [number, number, number][]
  iterations: number
}

/**
 * Rough on-screen box of a node in layout units, by kind (ids are `<kind>:...`). Tags and pills are
 * much wider than tall, so spacing is done with boxes, not circles.
 */
const BOX: Record<string, [w: number, h: number]> = {
  paper: [80, 80],
  value: [300, 70],
  claim: [700, 120],
  concept: [450, 100],
  rq: [700, 110],
  project: [450, 110],
}
const boxOf = (id: string): [number, number] => BOX[id.slice(0, id.indexOf(':'))] ?? [60, 60]

/**
 * How strongly each kind of node pushes others away (like an electric charge) and the radius it
 * keeps clear. Tags and pills push harder than paper dots so labels get room.
 */
const CHARGE: Record<string, number> = {
  paper: -900,
  value: -1800,
  claim: -3200,
  concept: -2600,
  rq: -3600,
  project: -3600,
}
const kindOf = (id: string): string => id.slice(0, id.indexOf(':'))
const charge = (id: string): number => CHARGE[kindOf(id)] ?? -900
const radius = (id: string): number => {
  const [w, h] = boxOf(id)
  return (w + h) / 4
}

interface SimNode extends SimulationNodeDatum {
  id: string
}

/**
 * Charge-and-spring layout over a job: every node repels every other (Barnes–Hut), each edge is a
 * spring whose strength comes from its weight (the lens's anchor edges pull hardest), and nodes keep
 * a clear radius. Fixed nodes (anchors, settled nodes) don't move. Advanced in small steps so the
 * worker can yield between them; it cools over `job.iterations` ticks and stops at equilibrium.
 */
export class Layout {
  private readonly nodes: SimNode[]
  private readonly sim: Simulation<SimNode, undefined>

  constructor(private readonly job: LayoutJob) {
    this.nodes = job.ids.map((id, i) => {
      const x = job.xy[2 * i]!
      const y = job.xy[2 * i + 1]!
      return job.fixed[i] ? { id, x, y, fx: x, fy: y } : { id, x, y }
    })
    const links = job.edges
      .filter(([a, b]) => a !== b)
      .map(([a, b, weight]) => ({ source: a, target: b, weight }))
    const linked = new Set(links.flatMap((l) => [l.source, l.target]))
    this.sim = forceSimulation(this.nodes)
      .stop()
      .alphaDecay(1 - Math.pow(0.001, 1 / Math.max(job.iterations, 1)))
      .velocityDecay(0.4)
      .force(
        'charge',
        forceManyBody<SimNode>()
          .strength((n) => charge(n.id))
          .distanceMax(1500)
          .theta(0.9),
      )
      .force(
        'link',
        forceLink<SimNode, { source: number; target: number; weight: number }>(links)
          .id((_, i) => i)
          .strength((l) => Math.min(1, l.weight / 4))
          .distance((l) => (l.weight >= 1 ? 220 : 360)),
      )
      .force('collide', forceCollide<SimNode>((n) => radius(n.id)).strength(0.8))
      // A gentle pull to the middle; stronger for unlinked nodes (e.g. uncited papers) so they don't drift off.
      .force(
        'x',
        forceX<SimNode>(0).strength((_, i) => (linked.has(i) ? 0.015 : 0.12)),
      )
      .force(
        'y',
        forceY<SimNode>(0).strength((_, i) => (linked.has(i) ? 0.015 : 0.12)),
      )
  }

  /** Runs `iterations` more ticks and returns all positions (same layout as the job's `xy`). */
  step(iterations: number): Float32Array {
    this.sim.tick(iterations)
    separate(this.nodes)
    const xy = new Float32Array(this.job.ids.length * 2)
    this.nodes.forEach((n, i) => {
      xy[2 * i] = n.x!
      xy[2 * i + 1] = n.y!
    })
    return xy
  }
}

/**
 * Pushes overlapping node boxes apart along the axis that overlaps least (fixed nodes stay put).
 * The collide force keeps circles apart; tags are much wider than tall, so boxes finish the job.
 * Uses a grid so it stays cheap for thousands of nodes.
 */
function separate(nodes: SimNode[], passes = 2): void {
  const cell = 750
  const fixed = (n: SimNode) => n.fx != null
  for (let pass = 0; pass < passes; pass++) {
    const grid = new Map<string, SimNode[]>()
    for (const n of nodes) {
      const key = `${Math.floor(n.x! / cell)},${Math.floor(n.y! / cell)}`
      grid.set(key, [...(grid.get(key) ?? []), n])
    }
    for (const a of nodes) {
      const cx = Math.floor(a.x! / cell)
      const cy = Math.floor(a.y! / cell)
      const [aw, ah] = boxOf(a.id)
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (const b of grid.get(`${cx + dx},${cy + dy}`) ?? []) {
            if (b.id <= a.id) continue
            const [bw, bh] = boxOf(b.id)
            const ddx = b.x! - a.x!
            const ddy = b.y! - a.y!
            const ox = (aw + bw) / 2 - Math.abs(ddx)
            const oy = (ah + bh) / 2 - Math.abs(ddy)
            if (ox <= 0 || oy <= 0) continue
            // Move along the cheaper axis; split the move unless one side is fixed.
            const [mx, my] = ox < oy ? [ddx < 0 ? -ox : ox, 0] : [0, ddy < 0 ? -oy : oy]
            const shareA = fixed(a) ? 0 : fixed(b) ? 1 : 0.5
            const shareB = fixed(b) ? 0 : fixed(a) ? 1 : 0.5
            a.x! -= mx * shareA
            a.y! -= my * shareA
            b.x! += mx * shareB
            b.y! += my * shareB
          }
    }
  }
}
