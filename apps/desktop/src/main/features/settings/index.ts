import type { Handlers } from '../../ipc'
import type { Settings, StrataApi } from '../../../shared/api'
import { readJson, writeJson } from '../../jsonStore'

const FILE = 'settings.json'
const DEFAULTS: Settings = { contactEmail: '', citationStyle: 'apa' }

export const settings: StrataApi['settings'] = {
  get: async () => ({ ...DEFAULTS, ...(await readJson<Partial<Settings>>(FILE, {})) }),
  async set(patch) {
    const next = { ...(await settings.get()), ...patch }
    await writeJson(FILE, next)
    return next
  },
}

export const handlers: Handlers = { settings }
