import type { Handlers } from '../../ipc'
import { CONCEPT_COMMANDS, type StrataApi } from '../../../shared/api'
import { forward } from '../forward'
import { session } from '../vault/session'

export const concepts: StrataApi['concepts'] = {
  ...forward(...CONCEPT_COMMANDS),
  async list(projectId) {
    const { index } = session()
    await index.idle()
    return index.entities('concept').filter((c) => c.projectId === projectId && !c.archived)
  },
}

export const handlers: Handlers = { concepts }
