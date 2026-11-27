import type { Claim, Concept, Paper } from '../model/types'
import { assertSafeId } from '../model/safeId'
import {
  decodeClaim,
  decodeConcept,
  decodePaper,
  encodeClaim,
  encodeConcept,
  encodePaper,
} from './codec'
import type { VaultFs } from './fs'
import { parseManifest, VAULT_FILE, type VaultManifest } from './manifest'

export interface EntityMap {
  paper: Paper
  claim: Claim
  concept: Concept
}
export type EntityKind = keyof EntityMap

interface Codec<T> {
  dir: string
  encode(e: T): string
  decode(id: string, text: string): T
}

const CODECS: { [K in EntityKind]: Codec<EntityMap[K]> } = {
  paper: { dir: 'papers', encode: encodePaper, decode: decodePaper },
  claim: { dir: 'claims', encode: encodeClaim, decode: decodeClaim },
  concept: { dir: 'concepts', encode: encodeConcept, decode: decodeConcept },
}

/** A change to the vault. `external` ones come from the file watcher (another program edited a file). */
export interface VaultChange {
  kind: EntityKind | 'manifest'
  /** File name without extension; empty for the manifest. */
  id: string
  op: 'upsert' | 'remove'
  origin: 'self' | 'external'
}

export type ChangeListener = (change: VaultChange) => void

const pathOf = (kind: EntityKind, id: string) => `${CODECS[kind].dir}/${assertSafeId(id)}.md`

function classify(path: string): Pick<VaultChange, 'kind' | 'id'> | null {
  if (path === VAULT_FILE) return { kind: 'manifest', id: '' }
  const m = /^(papers|claims|concepts)\/([^/]+)\.md$/.exec(path)
  if (!m) return null
  const kind = (Object.keys(CODECS) as EntityKind[]).find((k) => CODECS[k].dir === m[1])!
  return { kind, id: m[2]! }
}

export interface VaultOptions {
  /** Called when the first watcher event of a burst arrives; must call `vault.flush()` after a short delay. */
  scheduleFlush(): void
}

/**
 * The vault folder: strata.json plus one markdown file per paper, claim and concept.
 * Every write is atomic (via VaultFs) and announced as a `self` change; edits made by other
 * programs are detected through the watcher, debounced, and announced as `external` changes.
 */
export class Vault {
  /** Files that could not be parsed; the rest of the vault keeps working. */
  readonly problems: string[] = []
  private current: VaultManifest
  private readonly listeners = new Set<ChangeListener>()
  /** Last content we wrote per path (null = we deleted it), to recognise our own watcher echoes. */
  private readonly written = new Map<string, string | null>()
  private pending = new Set<string>()
  /** Tail of the write queue per path: writes, removals and read-modify-writes of one file never overlap. */
  private readonly queues = new Map<string, Promise<unknown>>()
  private stopWatching: () => void

  private constructor(
    private readonly fs: VaultFs,
    manifest: VaultManifest,
    private readonly options: VaultOptions,
  ) {
    this.current = manifest
    this.stopWatching = fs.watch((path) => {
      if (!classify(path)) return
      if (this.pending.size === 0) this.options.scheduleFlush()
      this.pending.add(path)
    })
  }

  static async open(fs: VaultFs, options: VaultOptions): Promise<Vault> {
    const text = await fs.readText(VAULT_FILE)
    if (text === null) throw new Error(`No ${VAULT_FILE}; this is not a Strata vault`)
    return new Vault(fs, parseManifest(text), options)
  }

  get manifest(): VaultManifest {
    return this.current
  }

  async writeManifest(manifest: VaultManifest): Promise<void> {
    await this.serial(VAULT_FILE, () => this.put(VAULT_FILE, JSON.stringify(manifest, null, 2)))
    this.current = manifest
    this.emit({ kind: 'manifest', id: '', op: 'upsert', origin: 'self' })
  }

  async read<K extends EntityKind>(kind: K, id: string): Promise<EntityMap[K] | null> {
    const text = await this.fs.readText(pathOf(kind, id))
    return text === null ? null : CODECS[kind].decode(id, text)
  }

  write<K extends EntityKind>(kind: K, entity: EntityMap[K]): Promise<void> {
    return this.serial(pathOf(kind, entity.id), () => this.save(kind, entity))
  }

  /**
   * Re-reads an entity and writes back what `change` made of it, as one step no other write to the
   * same file can interleave with. Returns false when the entity does not exist.
   */
  update<K extends EntityKind>(
    kind: K,
    id: string,
    change: (entity: EntityMap[K]) => void,
  ): Promise<boolean> {
    return this.serial(pathOf(kind, id), async () => {
      const entity = await this.read(kind, id)
      if (!entity) return false
      change(entity)
      await this.save(kind, entity)
      return true
    })
  }

  remove(kind: EntityKind, id: string): Promise<void> {
    const path = pathOf(kind, id)
    return this.serial(path, async () => {
      this.written.set(path, null)
      await this.fs.remove(path)
      this.emit({ kind, id, op: 'remove', origin: 'self' })
    })
  }

  /** Ids of every file of a kind, e.g. to know which citekeys are taken. */
  async ids(kind: EntityKind): Promise<string[]> {
    const files = await this.fs.list(CODECS[kind].dir)
    return files.filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3))
  }

  /** Reads and parses every entity of a kind; unreadable files are skipped and listed in `problems`. */
  async readAll<K extends EntityKind>(kind: K): Promise<EntityMap[K][]> {
    const out: EntityMap[K][] = []
    for (const id of await this.ids(kind)) {
      try {
        const e = await this.read(kind, id)
        if (e) out.push(e)
      } catch (err) {
        this.problems.push(
          `${pathOf(kind, id)}: ${err instanceof Error ? err.message : String(err)}`,
        )
      }
    }
    return out
  }

  onChange(listener: ChangeListener): () => void {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  /** Processes the watcher events collected so far; announces the ones that are real external edits. */
  async flush(): Promise<void> {
    const paths = [...this.pending]
    this.pending = new Set()
    for (const path of paths) {
      const target = classify(path)
      if (!target) continue
      const text = await this.fs.readText(path)
      if (this.written.has(path) && this.written.get(path) === text) continue
      try {
        if (target.kind === 'manifest') {
          if (text === null) continue
          this.current = parseManifest(text)
        } else if (text !== null) CODECS[target.kind].decode(target.id, text)
      } catch (err) {
        this.problems.push(`${path}: ${err instanceof Error ? err.message : String(err)}`)
        continue
      }
      this.written.set(path, text)
      this.emit({ ...target, op: text === null ? 'remove' : 'upsert', origin: 'external' })
    }
  }

  close(): void {
    this.stopWatching()
    this.listeners.clear()
  }

  private async save<K extends EntityKind>(kind: K, entity: EntityMap[K]): Promise<void> {
    const codec = CODECS[kind] as Codec<EntityMap[K]>
    await this.put(pathOf(kind, entity.id), codec.encode(entity))
    this.emit({ kind, id: entity.id, op: 'upsert', origin: 'self' })
  }

  private serial<T>(path: string, task: () => Promise<T>): Promise<T> {
    const run = (this.queues.get(path) ?? Promise.resolve()).then(task)
    const tail = run.catch(() => undefined)
    this.queues.set(path, tail)
    void tail.then(() => this.queues.get(path) === tail && this.queues.delete(path))
    return run
  }

  private async put(path: string, text: string): Promise<void> {
    this.written.set(path, text)
    await this.fs.writeText(path, text)
  }

  private emit(change: VaultChange): void {
    this.listeners.forEach((l) => l(change))
  }
}
