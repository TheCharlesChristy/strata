/** Everything the vault needs from a file system. Paths are vault-relative, with `/` separators. */
export interface VaultFs {
  readText(path: string): Promise<string | null>
  /** Atomic: readers see the old or the new content, never a partial file. */
  writeText(path: string, text: string): Promise<void>
  remove(path: string): Promise<void>
  /** File names directly inside `dir` (empty when it does not exist). */
  list(dir: string): Promise<string[]>
  /** Reports vault-relative paths that changed on disk. Returns an unsubscribe function. */
  watch(onChange: (path: string) => void): () => void
}
