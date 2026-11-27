import type { VaultFs } from '../vault/fs'

/** In-memory VaultFs for tests. Every write emits a watch event, like a real file system. */
export class MemoryFs implements VaultFs {
  readonly files = new Map<string, string>()
  private listeners = new Set<(path: string) => void>()

  async readText(path: string) {
    return this.files.get(path) ?? null
  }
  async writeText(path: string, text: string) {
    this.files.set(path, text)
    this.emit(path)
  }
  async remove(path: string) {
    this.files.delete(path)
    this.emit(path)
  }
  async list(dir: string) {
    const prefix = dir ? `${dir}/` : ''
    return [...this.files.keys()]
      .filter((p) => p.startsWith(prefix) && !p.slice(prefix.length).includes('/'))
      .map((p) => p.slice(prefix.length))
  }
  watch(onChange: (path: string) => void) {
    this.listeners.add(onChange)
    return () => void this.listeners.delete(onChange)
  }
  private emit(path: string) {
    this.listeners.forEach((l) => l(path))
  }
}
