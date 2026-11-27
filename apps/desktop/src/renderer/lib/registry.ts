import { createStore, useStore } from './store'

/** A tiny keyed list: features add items at load time, hosts read them reactively. */
export interface Registry<T extends { id: string }> {
  /** Adds an item (re-registering an id replaces it) and returns a function that removes it. */
  register(item: T): () => void
  get(): readonly T[]
  use(): readonly T[]
}

export function createRegistry<T extends { id: string }>(): Registry<T> {
  const items = createStore<readonly T[]>([])
  return {
    register(item) {
      items.set((list) => [...list.filter((i) => i.id !== item.id), item])
      return () => items.set((list) => list.filter((i) => i !== item))
    },
    get: items.get,
    use: () => useStore(items),
  }
}
