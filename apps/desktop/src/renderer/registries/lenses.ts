import type { ComponentType } from 'react'
import { createStore, useStore } from '../lib/store'
import { createRegistry } from '../lib/registry'

/** A way to look at the project (graph, table, matrix). The graph route renders the active one. */
export interface Lens {
  id: string
  label: string
  /** Tab order; lower first. */
  order: number
  component: ComponentType
}

const lenses = createRegistry<Lens>()
export const registerLens = lenses.register
export const useLenses = (): readonly Lens[] => [...lenses.use()].sort((a, b) => a.order - b.order)

const active = createStore('graph')
export const useActiveLens = (): string => useStore(active)
export const setActiveLens = (id: string): void => active.set(id)
