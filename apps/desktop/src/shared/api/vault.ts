import type { ProjectExportFormat, VaultManifest } from '@strata/core'
import type { Methods } from './util'

export interface VaultInfo {
  path: string
  name: string
}

export interface RepairReport {
  /** Papers found when the index was rebuilt from the files. */
  papers: number
  /** Vault-relative paths of copies a sync tool set aside; the user decides which version to keep. */
  conflicts: string[]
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
  /** Zips the whole vault to a path the user picks; returns it, or null when cancelled. */
  backup(): Promise<string | null>
  /** Writes one project to a file the user picks; returns the path, or null when cancelled. */
  exportProject(projectId: string, format: ProjectExportFormat): Promise<string | null>
  /** Rebuilds the index from the files and lists sync-conflict copies. */
  repair(): Promise<RepairReport>
}

export const vaultMethods: Methods<VaultApi> = {
  create: true,
  open: true,
  choose: true,
  recent: true,
  manifest: true,
  saveManifest: true,
  backup: true,
  exportProject: true,
  repair: true,
}
