import type { StrataApi } from '../../../shared/api'
import { session } from '../vault/session'

export const history: StrataApi['history'] = {
  undo: () => session().history.undo(),
  redo: () => session().history.redo(),
}
