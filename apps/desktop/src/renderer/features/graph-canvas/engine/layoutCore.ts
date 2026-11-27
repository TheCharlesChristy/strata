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

/** ForceAtlas2 over a job, advanced in small steps so the host can yield between them. */
export class Layout {
  private readonly graph = new Graph({ type: 'undirected', multi: false })
  private readonly settings

  constructor(private readonly job: LayoutJob) {
    job.ids.forEach((id, i) =>
      this.graph.addNode(id, { x: job.xy[2 * i]!, y: job.xy[2 * i + 1]!, fixed: job.fixed[i] }),
    )
    for (const [a, b, weight] of job.edges) {
      const [s, t] = [job.ids[a]!, job.ids[b]!]
      if (s !== t && !this.graph.hasEdge(s, t)) this.graph.addEdge(s, t, { weight })
    }
    this.settings = {
      ...inferSettings(job.ids.length),
      barnesHutOptimize: job.ids.length > 300,
      scalingRatio: 8,
      strongGravityMode: false,
      gravity: 0.05,
      edgeWeightInfluence: 1,
    }
  }

  /** Runs `iterations` more steps and returns all positions (same layout as the job's `xy`). */
  step(iterations: number): Float32Array {
    forceAtlas2.assign(this.graph, { iterations, settings: this.settings, getEdgeWeight: 'weight' })
    const xy = new Float32Array(this.job.ids.length * 2)
    this.job.ids.forEach((id, i) => {
      xy[2 * i] = this.graph.getNodeAttribute(id, 'x') as number
      xy[2 * i + 1] = this.graph.getNodeAttribute(id, 'y') as number
    })
    return xy
  }
}
