import type { PaperStatus } from '@strata/core'
import { createStore } from '../../lib/store'
import { setDark } from './model/palette'

/**
 * Whether the dark theme is showing. It follows prefers-color-scheme, which main drives from the
 * Appearance setting (nativeTheme), so the canvas palette switches with the CSS.
 */
const scheme = globalThis.matchMedia?.('(prefers-color-scheme: dark)')
setDark(Boolean(scheme?.matches))
export const darkTheme = createStore(Boolean(scheme?.matches))
scheme?.addEventListener('change', (e) => {
  setDark(e.matches)
  darkTheme.set(e.matches)
})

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
