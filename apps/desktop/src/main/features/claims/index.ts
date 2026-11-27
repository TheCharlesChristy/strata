import type { Handlers } from '../../ipc'
import { CLAIM_COMMANDS, type StrataApi } from '../../../shared/api'
import { forward } from '../forward'
import { session } from '../vault/session'

export const claims: StrataApi['claims'] = {
  ...forward(...CLAIM_COMMANDS),
  async list(projectId) {
    const { index } = session()
    await index.idle()
    return index.entities('claim').filter((c) => c.projectId === projectId && !c.archived)
  },
}

export const handlers: Handlers = { claims }
