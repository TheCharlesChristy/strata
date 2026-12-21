import { createStore, useStore } from '../lib/store'

/** Route ids come from feature folders; 'papers' is where the app opens. */
const current = createStore('papers')
let previous = 'papers'

export const useRoute = (): string => useStore(current)
export const getRoute = (): string => current.get()

export const navigate = (id: string): void => {
  const here = current.get()
  if (here !== id) previous = here
  current.set(id)
}

/** Returns to the screen you came from, or `fallback` when there is none. */
export const goBack = (fallback = 'papers'): void =>
  navigate(previous && previous !== current.get() ? previous : fallback)
