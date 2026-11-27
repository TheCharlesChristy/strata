import type { GraphData } from '@strata/core'
import type { Methods } from './util'

/** Node positions of one lens: node id -> [x, y]. */
export type LayoutPositions = Record<string, [number, number]>

export interface GraphApi {
  /** `colourBy`: a dimension id or `rq`; defaults to the project's colour-by dimension. */
  get(projectId: string, colourBy?: string): Promise<GraphData>
  /** Saved node positions of a lens (`rq` or `dim:<dimensionId>`); empty when never laid out. */
  layout(projectId: string, lens: string): Promise<LayoutPositions>
  saveLayout(projectId: string, lens: string, positions: LayoutPositions): Promise<void>
}

export const graphMethods: Methods<GraphApi> = { get: true, layout: true, saveLayout: true }
