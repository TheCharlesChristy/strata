import { API_METHODS, type Namespace } from '../../shared/api'
import type { Handlers } from '../ipc'

export interface FeatureModule {
  handlers?: Handlers
  /** Optional start-up hook for features with non-IPC wiring (windows, views, listeners). */
  setup?(): void
}

/** Merges every feature's handlers; each namespace must be implemented exactly once. */
export function collectHandlers(modules: Record<string, FeatureModule>): Handlers {
  const all: Record<string, unknown> = {}
  for (const [path, mod] of Object.entries(modules)) {
    for (const [ns, impl] of Object.entries(mod.handlers ?? {})) {
      if (ns in all) throw new Error(`Namespace "${ns}" is implemented twice (${path})`)
      all[ns] = impl
    }
  }
  const missing = (Object.keys(API_METHODS) as Namespace[]).filter((ns) => !(ns in all))
  if (missing.length) throw new Error(`No main handlers for: ${missing.join(', ')}`)
  return all as Handlers
}
