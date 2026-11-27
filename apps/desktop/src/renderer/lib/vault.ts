import type { VaultInfo } from '@shared/api'
import { createStore, useStore } from './store'

const current = createStore<VaultInfo | null>(null)

export const useVault = (): VaultInfo | null => useStore(current)
export const setVault = (v: VaultInfo | null): void => current.set(v)
