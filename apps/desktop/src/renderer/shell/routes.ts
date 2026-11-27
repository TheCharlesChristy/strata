import type { ComponentType } from 'react'
import type { IconName } from '@strata/ui'

export interface RouteDef {
  id: string
  label: string
  icon: IconName
  component: ComponentType
  /** Rail position, lower first (graph 10, reader 20, inbox 30, setup 40, settings 50). */
  order: number
}

/**
 * Every `features/<name>/index.ts(x)` is loaded automatically (so its commands, lenses, panels and
 * slots register themselves); a module that exports `route` also gets a rail button.
 */
const modules = import.meta.glob<{ route?: RouteDef }>('../features/*/index.{ts,tsx}', {
  eager: true,
})

export const routes: readonly RouteDef[] = Object.values(modules)
  .flatMap((m) => (m.route ? [m.route] : []))
  .sort((a, b) => a.order - b.order)
