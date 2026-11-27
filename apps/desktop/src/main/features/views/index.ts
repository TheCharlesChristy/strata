import { projectPapers } from '@strata/core'
import type { Handlers } from '../../ipc'
import type { StrataApi } from '../../../shared/api'
import { session } from '../vault/session'

export const views: StrataApi['views'] = {
  async papers(projectId) {
    const { index } = session()
    await index.idle()
    return projectPapers(index.entities('paper'), projectId)
  },
}

export const handlers: Handlers = { views }
