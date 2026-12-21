export { History, type HistoryEntry } from './history'
export * from './model/types'
export { makeCitekey } from './model/citekey'
export { assertSafeId } from './model/safeId'
export { slugify, uniqueId } from './model/slug'
export {
  VAULT_DIRS,
  VAULT_FILE,
  createManifest,
  parseManifest,
  validateVaultName,
  type VaultManifest,
  type VaultSettings,
} from './vault/manifest'
export {
  Vault,
  type ChangeListener,
  type EntityKind,
  type EntityMap,
  type VaultChange,
  type VaultOptions,
} from './vault/vault'
export type { VaultFs } from './vault/fs'
export { Index, type SearchHit } from './index/index'
export type { SqlDb, SqlSource, SqlValue } from './index/sqlite'
export {
  buildGraph,
  claimStatus,
  THIN_RQ_PAPERS,
  type GraphInput,
  type GraphOptions,
} from './graph/build'
export { nid } from './graph/edges'
export type { GhostPaper, GraphData, GraphNode, NodeKind } from './graph/types'
export * from './highlights'
export { createCommands, type Commands } from './commands'
export * from './import/net'
export * from './import/files'
export * from './pdfs'
export * from './expand'
export * from './views'
export { exportProjectData, type ProjectExportFormat } from './vault/export'
export * from './ai/suggestions'
