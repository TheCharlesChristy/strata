import type { VaultInfo } from '../../../shared/api'

let current: VaultInfo | null = null

/** The vault the window currently has open; other features read it from here. */
export const openVault = (): VaultInfo | null => current
export const setOpenVault = (v: VaultInfo): void => {
  current = v
}
