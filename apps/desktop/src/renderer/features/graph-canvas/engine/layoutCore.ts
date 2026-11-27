import Graph from 'graphology'
import forceAtlas2, { inferSettings } from 'graphology-layout-forceatlas2'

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
  paper: [50, 50],
  value: [300, 70],
  claim: [700, 120],
  concept: [450, 100],
  rq: [700, 110],
  project: [450, 110],
}
const boxOf = (id: string): [number, number] => BOX[id.slice(0, id.indexOf(':'))] ?? [60, 60]

/** ForceAtlas2 over a job, advanced in small steps so the host can yield between them. */
export class Layout {
  private readonly graph = new Graph({ type: 'undirected', multi: false })
  private readonly settings

  constructor(private readonly job: LayoutJob) {
    job.ids.forEach((id, i) =>
      this.graph.addNode(id, {
        x: job.xy[2 * i]!,
        y: job.xy[2 * i + 1]!,
        fixed: job.fixed[i],
      }),
    )
    for (const [a, b, weight] of job.edges) {
      const [s, t] = [job.ids[a]!, job.ids[b]!]
      if (s !== t && !this.graph.hasEdge(s, t)) this.graph.addEdge(s, t, { weight })
    }
    this.settings = {
      ...inferSettings(job.ids.length),
      barnesHutOptimize: job.ids.length > 300,
      scalingRatio: 10,
      strongGravityMode: false,
      gravity: 0.05,
      edgeWeightInfluence: 1,
    }
  }

  /** Runs `iterations` more steps and returns all positions (same layout as the job's `xy`). */
  step(iterations: number): Float32Array {
    forceAtlas2.assign(this.graph, { iterations, settings: this.settings, getEdgeWeight: 'weight' })
    separate(this.graph)
    const xy = new Float32Array(this.job.ids.length * 2)
    this.job.ids.forEach((id, i) => {
      xy[2 * i] = this.graph.getNodeAttribute(id, 'x') as number
      xy[2 * i + 1] = this.graph.getNodeAttribute(id, 'y') as number
    })
    return xy
  }
}

/**
 * Pushes overlapping node boxes apart along the axis that overlaps least (fixed nodes stay put),
 * using a grid so it stays cheap for thousands of nodes. ForceAtlas2's own size adjustment fights
 * the anchors, so this runs after it.
 */
function separate(graph: Graph, passes = 4): void {
  const cell = 750
  for (let pass = 0; pass < passes; pass++) {
    const grid = new Map<string, string[]>()
    graph.forEachNode((id, a) => {
      const key = `${Math.floor((a.x as number) / cell)},${Math.floor((a.y as number) / cell)}`
      grid.set(key, [...(grid.get(key) ?? []), id])
    })
    graph.forEachNode((id, a) => {
      const cx = Math.floor((a.x as number) / cell)
      const cy = Math.floor((a.y as number) / cell)
      const [aw, ah] = boxOf(id)
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (const other of grid.get(`${cx + dx},${cy + dy}`) ?? []) {
            if (other <= id) continue
            const b = graph.getNodeAttributes(other)
            const [bw, bh] = boxOf(other)
            const ddx = (b.x as number) - (a.x as number)
            const ddy = (b.y as number) - (a.y as number)
            const ox = (aw + bw) / 2 - Math.abs(ddx)
            const oy = (ah + bh) / 2 - Math.abs(ddy)
            if (ox <= 0 || oy <= 0) continue
            // Move along the cheaper axis; split the move unless one side is fixed.
            const [mx, my] =
              ox < oy ? [(ddx < 0 ? -ox : ox) || ox, 0] : [0, (ddy < 0 ? -oy : oy) || oy]
            const shareA = a.fixed ? 0 : b.fixed ? 1 : 0.5
            const shareB = b.fixed ? 0 : a.fixed ? 1 : 0.5
            graph.setNodeAttribute(id, 'x', (a.x as number) - mx * shareA)
            graph.setNodeAttribute(id, 'y', (a.y as number) - my * shareA)
            graph.setNodeAttribute(other, 'x', (b.x as number) + mx * shareB)
            graph.setNodeAttribute(other, 'y', (b.y as number) + my * shareB)
          }
    })
  }
}
