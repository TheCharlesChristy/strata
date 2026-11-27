import { createStore, useStore } from '../lib/store'

/** Route ids come from feature folders; 'graph' is the landing route. */
const current = createStore('graph')

export const useRoute = (): string => useStore(current)
export const navigate = (id: string): void => current.set(id)
