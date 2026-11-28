import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { SqlSource } from '@strata/core'

/** The index database at `<vault>/.strata/index.sqlite` (node:sqlite ships FTS5 in Electron). */
export function sqliteSource(vaultPath: string): SqlSource {
  const dir = join(vaultPath, '.strata')
  const file = join(dir, 'index.sqlite')
  return {
    open() {
      mkdirSync(dir, { recursive: true })
      const db = new DatabaseSync(file)
      return {
        exec: (sql) => db.exec(sql),
        run: (sql, ...params) => void db.prepare(sql).run(...params),
        all: <T>(sql: string, ...params: (string | number | null)[]) =>
          db.prepare(sql).all(...params) as T[],
        close: () => db.close(),
      }
    },
    reset() {
      for (const suffix of ['', '-wal', '-shm', '-journal']) rmSync(file + suffix, { force: true })
    },
  }
}
