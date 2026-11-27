import type { Paper } from '@strata/core'
import type { Methods } from './util'

/** Owner: table-matrix. */
export interface ViewsApi {
  /** Every non-archived paper of the project, in full (table rows and matrix cells are derived from them). */
  papers(projectId: string): Promise<Paper[]>
}

export const viewsMethods: Methods<ViewsApi> = { papers: true }
