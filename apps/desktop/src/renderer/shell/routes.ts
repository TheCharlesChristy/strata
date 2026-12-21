import type { ComponentType } from 'react'
import type { IconName } from '@strata/ui'

export interface RouteDef {
  id: string
  label: string
  icon?: IconName
  component: ComponentType
  /** Position in the top bar, lower first (papers 10, map 20, project 30). */
  order: number
  /** One plain sentence on what the tab is for, shown when you point at it. */
  hint?: string
  /** Shown as a tab in the top bar. Other routes are reached from the screen that needs them. */
  nav?: boolean
  /** The tab that stays highlighted while this route is open (reader, review and settings). */
  parent?: string
}

/**
 * Every `features/<name>/index.ts(x)` is loaded automatically (so its commands, lenses, panels and
 * slots register themselves); a module that exports `route` also becomes a screen.
 */
const modules = import.meta.glob<{ route?: RouteDef }>('../features/*/index.{ts,tsx}', {
  eager: true,
})

export const routes: readonly RouteDef[] = Object.values(modules)
  .flatMap((m) => (m.route ? [m.route] : []))
  .sort((a, b) => a.order - b.order)

export const navRoutes: readonly RouteDef[] = routes.filter((r) => r.nav)
