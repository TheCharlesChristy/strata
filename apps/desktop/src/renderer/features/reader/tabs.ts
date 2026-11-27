import { createStore, useStore } from '../../lib/store'

/** Paper ids open in the reader, in tab order. The active one is `selection.paperId`. */
const tabs = createStore<readonly string[]>([])

export const useTabs = (): readonly string[] => useStore(tabs)

export const addTab = (id: string): void =>
  tabs.set((list) => (list.includes(id) ? list : [...list, id]))

/** Removes a tab; returns the paper to show next (a neighbour), or null when none is left. */
export function closeTab(id: string): string | null {
  const list = tabs.get()
  const at = list.indexOf(id)
  const rest = list.filter((t) => t !== id)
  tabs.set(rest)
  return rest[Math.min(at, rest.length - 1)] ?? null
}

/** The tab `by` places away from `id`, wrapping around. */
export function neighbour(id: string, by: number): string | null {
  const list = tabs.get()
  return list.length ? list[(list.indexOf(id) + by + list.length) % list.length]! : null
}
