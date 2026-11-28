import { nativeTheme } from 'electron'
import type { Handlers } from '../../ipc'
import type { Settings, StrataApi } from '../../../shared/api'
import { readJson, writeJson } from '../../jsonStore'

const FILE = 'settings.json'
const DEFAULTS: Settings = {
  contactEmail: '',
  citationStyle: 'apa',
  theme: 'system',
  voice: 'af_heart',
  speechRate: 1,
}

export const settings: StrataApi['settings'] = {
  get: async () => ({ ...DEFAULTS, ...(await readJson<Partial<Settings>>(FILE, {})) }),
  async set(patch) {
    const next = { ...(await settings.get()), ...patch }
    await writeJson(FILE, next)
    nativeTheme.themeSource = next.theme
    return next
  },
}

/**
 * The theme is applied through Electron's nativeTheme, so the renderer's prefers-color-scheme (CSS
 * and the graph palette) and the native window parts all follow it.
 */
export const setup = (): void =>
  void settings.get().then((s) => (nativeTheme.themeSource = s.theme))

export const handlers: Handlers = { settings }
