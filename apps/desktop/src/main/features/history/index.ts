import type { Handlers } from '../../ipc'
import type { StrataApi } from '../../../shared/api'
import { session } from '../vault/session'

export const history: StrataApi['history'] = {
  undo: () => session().history.undo(),
  redo: () => session().history.redo(),
  begin: async () => session().history.begin(),
  end: async (label) => session().history.end(label),
}

export const handlers: Handlers = { history }
