import type { Handlers } from '../../ipc'
import { buildGraph } from '@strata/core'
import type { StrataApi } from '../../../shared/api'
import { session } from '../vault/session'

export const graph: StrataApi['graph'] = {
  async get(projectId, colourBy) {
    const { index, vault } = session()
    await index.idle()
    return buildGraph(
      {
        ...vault.manifest,
        papers: index.entities('paper'),
        claims: index.entities('claim'),
        concepts: index.entities('concept'),
      },
      projectId,
      { colourBy },
    )
  },
}

export const handlers: Handlers = { graph }
