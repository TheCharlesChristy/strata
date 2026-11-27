import type { GraphData } from '@strata/core'
import type { Methods } from './util'

export interface GraphApi {
  /** `colourBy`: a dimension id or `rq`; defaults to the project's colour-by dimension. */
  get(projectId: string, colourBy?: string): Promise<GraphData>
}

export const graphMethods: Methods<GraphApi> = { get: true }
