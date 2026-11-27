import { createStore, useStore } from '../lib/store'
import { routes } from './routes'

const current = createStore(routes[0]!.id)

export const useRoute = (): string => useStore(current)
export const navigate = (id: string): void => current.set(id)
