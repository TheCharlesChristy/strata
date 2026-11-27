import { expose } from '../ipc'
import type { Namespace, StrataApi } from '../../shared/api'
import { collectHandlers, type FeatureModule } from './collect'

/** Every `features/<name>/index.ts` is loaded automatically; adding a feature edits no shared list. */
const modules = import.meta.glob<FeatureModule>('./*/index.ts', { eager: true })

export function registerFeatures(): void {
  const handlers = collectHandlers(modules)
  for (const [ns, impl] of Object.entries(handlers))
    expose(ns as Namespace, impl as StrataApi[Namespace])
  for (const mod of Object.values(modules)) mod.setup?.()
}
