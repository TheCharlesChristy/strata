import { claimEdges, conceptEdges, paperEdges, REF } from '../graph/edges'
import type { Claim, Concept, Dimension, Edge, Paper } from '../model/types'
import type { EntityKind, EntityMap, Vault, VaultChange } from '../vault/vault'
import type { SqlDb, SqlSource } from './sqlite'

const SCHEMA_VERSION = 1

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS nodes (kind TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (kind, id));
  CREATE TABLE IF NOT EXISTS edges (owner TEXT NOT NULL, source TEXT NOT NULL, target TEXT NOT NULL, json TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS edges_owner ON edges (owner);
  CREATE INDEX IF NOT EXISTS edges_source ON edges (source);
  CREATE INDEX IF NOT EXISTS edges_target ON edges (target);
  CREATE VIRTUAL TABLE IF NOT EXISTS fts USING fts5(kind UNINDEXED, id UNINDEXED, title, body);
`

export interface SearchHit {
  /** Graph node id, e.g. `paper:okafor2021graph`. */
  nodeId: string
  kind: string
  title: string
  /** Matching text with <mark> around hits. */
  snippet: string
}

const asNodeId = (kind: string, id: string) => `${kind}:${id}`

/**
 * Rebuildable SQLite cache of the vault: parsed entities (`nodes`), their edges and an FTS5 table
 * over titles, abstracts, notes and claims. The files stay the source of truth; any failure
 * (corrupt file, schema change, SQL error while applying a change) throws the cache away and rebuilds it.
 */
export class Index {
  private queue: Promise<void> = Promise.resolve()

  private constructor(
    private db: SqlDb,
    private readonly source: SqlSource,
  ) {}

  static async open(source: SqlSource): Promise<Index> {
    return new Index(await openDb(source), source)
  }

  /** Drops everything and re-reads the whole vault. */
  async rebuild(vault: Vault): Promise<void> {
    try {
      this.fill(vault, await readEverything(vault))
    } catch {
      await this.recover(vault)
    }
  }

  /** Keeps the index current: applies every vault change in order, own writes and external edits alike. */
  attach(vault: Vault): () => void {
    return vault.onChange((change) => {
      this.queue = this.queue.then(() => this.apply(vault, change))
    })
  }

  /** Resolves when all attached changes have been applied. */
  idle(): Promise<void> {
    return this.queue
  }

  entities<K extends EntityKind>(kind: K): EntityMap[K][] {
    return this.db
      .all<{ json: string }>('SELECT json FROM nodes WHERE kind = ?', kind)
      .map((r) => JSON.parse(r.json))
  }

  search(query: string, limit = 20): SearchHit[] {
    const tokens = query.match(/[\p{L}\p{N}]+/gu)
    if (!tokens) return []
    const match = tokens.map((t) => `"${t}"*`).join(' ')
    return this.db
      .all<{ kind: string; id: string; title: string; snippet: string }>(
        `SELECT kind, id, title, snippet(fts, 3, '<mark>', '</mark>', '…', 10) AS snippet
         FROM fts WHERE fts MATCH ? ORDER BY bm25(fts, 0, 0, 8, 1) LIMIT ?`,
        match,
        limit,
      )
      .map((r) => ({
        nodeId: asNodeId(r.kind, r.id),
        kind: r.kind,
        title: r.title,
        snippet: r.snippet,
      }))
  }

  /** Node ids within `depth` edges of a node (the local graph), following edges in both directions. */
  neighbours(nodeId: string, depth = 1): string[] {
    const seen = new Set([nodeId])
    let frontier = [nodeId]
    for (let d = 0; d < depth; d++) {
      const next: string[] = []
      for (const id of frontier)
        for (const other of this.adjacent(id))
          if (!seen.has(other)) {
            seen.add(other)
            next.push(other)
          }
      frontier = next
    }
    seen.delete(nodeId)
    return [...seen]
  }

  close(): void {
    this.db.close()
  }

  private adjacent(nodeId: string): string[] {
    const bare = nodeId.slice(nodeId.indexOf(':') + 1)
    const rows = this.db.all<{ source: string; target: string }>(
      'SELECT source, target FROM edges WHERE source = ? OR target = ? OR target = ?',
      nodeId,
      nodeId,
      REF + bare,
    )
    return rows.flatMap((r) => (r.source === nodeId ? this.resolve(r.target) : [r.source]))
  }

  private resolve(target: string): string[] {
    if (!target.startsWith(REF)) return [target]
    const row = this.db.all<{ kind: string }>(
      'SELECT kind FROM nodes WHERE id = ? LIMIT 1',
      target.slice(REF.length),
    )[0]
    return row ? [asNodeId(row.kind, target.slice(REF.length))] : []
  }

  private async apply(vault: Vault, change: VaultChange): Promise<void> {
    try {
      if (change.kind === 'manifest') {
        this.transaction(() => this.reindexManifest(vault))
        return
      }
      const entity = change.op === 'upsert' ? await vault.read(change.kind, change.id) : null
      this.transaction(() => {
        this.drop(change.kind as EntityKind, change.id)
        if (entity) this.insert(change.kind as EntityKind, entity, vault.manifest.dimensions)
      })
    } catch {
      // A failed recovery must not poison the queue: later changes still get their own attempt.
      await this.recover(vault).catch(() => undefined)
    }
  }

  private async recover(vault: Vault): Promise<void> {
    this.db.close()
    await this.source.reset()
    this.db = await openDb(this.source)
    this.fill(vault, await readEverything(vault))
  }

  private fill(vault: Vault, all: Everything): void {
    this.transaction(() => {
      for (const t of ['nodes', 'edges', 'fts']) this.db.exec(`DELETE FROM ${t}`)
      this.reindexManifest(vault)
      for (const p of all.papers) this.insert('paper', p, vault.manifest.dimensions)
      for (const c of all.claims) this.insert('claim', c, vault.manifest.dimensions)
      for (const c of all.concepts) this.insert('concept', c, vault.manifest.dimensions)
    })
  }

  /** Projects and RQs are searchable; paper edges depend on dimension types, so they are recomputed. */
  private reindexManifest(vault: Vault): void {
    const { projects, researchQuestions, dimensions } = vault.manifest
    this.db.run(`DELETE FROM fts WHERE kind IN ('project', 'rq')`)
    for (const p of projects) this.addText('project', p.id, p.title, p.description ?? '')
    for (const q of researchQuestions) this.addText('rq', q.id, `${q.code} ${q.text}`, '')
    this.db.run(`DELETE FROM edges WHERE owner LIKE 'paper:%'`)
    for (const p of this.entities('paper')) this.addEdges('paper', p.id, paperEdges(p, dimensions))
  }

  private insert<K extends EntityKind>(
    kind: K,
    entity: EntityMap[K],
    dimensions: Dimension[],
  ): void {
    this.db.run(
      'INSERT OR REPLACE INTO nodes (kind, id, json) VALUES (?, ?, ?)',
      kind,
      entity.id,
      JSON.stringify(entity),
    )
    if (kind === 'paper') {
      const p = entity as Paper
      this.addText(
        kind,
        p.id,
        p.title,
        [p.authors.map((a) => a.family).join(' '), p.venue, p.abstract, p.notes].join('\n'),
      )
      this.addEdges(kind, p.id, paperEdges(p, dimensions))
    } else if (kind === 'claim') {
      const c = entity as Claim
      this.addText(kind, c.id, c.text, [c.discussion, ...c.evidence.map((e) => e.quote)].join('\n'))
      this.addEdges(kind, c.id, claimEdges(c))
    } else {
      const c = entity as Concept
      this.addText(kind, c.id, c.title, c.body)
      this.addEdges(kind, c.id, conceptEdges(c))
    }
  }

  private drop(kind: EntityKind, id: string): void {
    this.db.run('DELETE FROM nodes WHERE kind = ? AND id = ?', kind, id)
    this.db.run('DELETE FROM edges WHERE owner = ?', asNodeId(kind, id))
    this.db.run('DELETE FROM fts WHERE kind = ? AND id = ?', kind, id)
  }

  private addText(kind: string, id: string, title: string, body: string): void {
    this.db.run(
      'INSERT INTO fts (kind, id, title, body) VALUES (?, ?, ?, ?)',
      kind,
      id,
      title,
      body,
    )
  }

  private addEdges(kind: string, id: string, edges: Edge[]): void {
    for (const e of edges)
      this.db.run(
        'INSERT INTO edges (owner, source, target, json) VALUES (?, ?, ?, ?)',
        asNodeId(kind, id),
        e.source,
        e.target,
        JSON.stringify(e),
      )
  }

  private transaction(fn: () => void): void {
    this.db.exec('BEGIN')
    try {
      fn()
      this.db.exec('COMMIT')
    } catch (err) {
      this.db.exec('ROLLBACK')
      throw err
    }
  }
}

interface Everything {
  papers: Paper[]
  claims: Claim[]
  concepts: Concept[]
}

async function readEverything(vault: Vault): Promise<Everything> {
  const [papers, claims, concepts] = await Promise.all([
    vault.readAll('paper'),
    vault.readAll('claim'),
    vault.readAll('concept'),
  ])
  return { papers, claims, concepts }
}

/** Opens the database and checks it; a corrupt or outdated file is deleted and recreated empty. */
async function openDb(source: SqlSource): Promise<SqlDb> {
  const attempt = (): SqlDb => {
    const db = source.open()
    try {
      const [{ user_version }] = db.all<{ user_version: number }>('PRAGMA user_version') as [
        { user_version: number },
      ]
      const [{ quick_check }] = db.all<{ quick_check: string }>('PRAGMA quick_check') as [
        { quick_check: string },
      ]
      if (quick_check !== 'ok' || (user_version !== 0 && user_version !== SCHEMA_VERSION))
        throw new Error('unusable index')
      db.exec(SCHEMA)
      db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`)
      return db
    } catch (err) {
      db.close()
      throw err
    }
  }
  try {
    return attempt()
  } catch {
    await source.reset()
    return attempt()
  }
}
