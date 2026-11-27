import type { VaultInfo } from '@shared/api'
import { createStore, useStore } from './store'

const current = createStore<VaultInfo | null>(null)

const revision = createStore(0)

export const useVault = (): VaultInfo | null => useStore(current)
/** Switching vault also bumps the revision, so the manifest, graph and lists reload from the new one. */
export const setVault = (v: VaultInfo | null): void => {
  current.set(v)
  revision.set((n) => n + 1)
}

/** Increases whenever the open vault changes (own edits, undo, external edits). Re-fetch data when it does. */
export const useRevision = (): number => useStore(revision)

/** Called once at startup; bumps the revision on every vault change notification from main. */
export const watchVaultChanges = (): (() => void) =>
  window.strata.onChange(() => revision.set((n) => n + 1))
