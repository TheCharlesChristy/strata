import type { PaperStatus } from '@strata/core'
import { createStore } from '../../lib/store'

/** The dimension the By-dimension view groups papers by; null = the default choice dimension. */
export const groupBy = createStore<string | null>(null)

/** "Show all links": off by default, so lines appear only for the hovered or selected node. */
export const showAllLinks = createStore(false)

/** Status filter of the top bar: papers with another status are faded, not hidden. */
export const statusFilter = createStore<PaperStatus | null>(null)

/** What the mounted canvas can do; the top bar, zoom buttons and commands call it. */
export interface Controller {
  fit(): void
  zoomIn(): void
  zoomOut(): void
  /** Centres a node and zooms in a little. */
  focus(id: string): void
}

let current: Controller | null = null
export const setController = (c: Controller | null): void => void (current = c)
export const controller = (): Controller | null => current
