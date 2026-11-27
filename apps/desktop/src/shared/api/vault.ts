import type { VaultManifest } from '@strata/core'
import type { Methods } from './util'

export interface VaultInfo {
  path: string
  name: string
}

export interface VaultApi {
  /** Creates `<parent>/<name>` as a new vault and opens it. */
  create(input: { parent: string; name: string }): Promise<VaultInfo>
  open(path: string): Promise<VaultInfo>
  /** Native folder picker; null when cancelled. */
  choose(): Promise<string | null>
  recent(): Promise<VaultInfo[]>
  /** strata.json of the open vault: projects, research questions, dimensions, settings. */
  manifest(): Promise<VaultManifest>
  saveManifest(manifest: VaultManifest): Promise<void>
}

export const vaultMethods: Methods<VaultApi> = {
  create: true,
  open: true,
  choose: true,
  recent: true,
  manifest: true,
  saveManifest: true,
}
