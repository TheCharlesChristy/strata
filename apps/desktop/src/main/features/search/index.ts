import type { Handlers } from '../../ipc'
import type { StrataApi } from '../../../shared/api'
import { session } from '../vault/session'

export const search: StrataApi['search'] = {
  async query(text, limit) {
    const { index } = session()
    await index.idle()
    return index.search(text, limit)
  },
}

export const handlers: Handlers = { search }
