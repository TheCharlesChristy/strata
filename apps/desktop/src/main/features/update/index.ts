import type { Handlers } from '../../ipc'
import type { StrataApi } from '../../../shared/api'
import { check, install, restart } from './updater'

export const update: StrataApi['update'] = {
  check: (auto) => check(auto),
  install: () => install(),
  restart: async () => restart(),
}

export const handlers: Handlers = { update }
