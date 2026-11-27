import { DatabaseSync } from 'node:sqlite'
import type { SqlDb, SqlSource } from '../index/sqlite'

export function sqlDb(path: string): SqlDb {
  const db = new DatabaseSync(path)
  return {
    exec: (sql) => db.exec(sql),
    run: (sql, ...params) => void db.prepare(sql).run(...params),
    all: <T>(sql: string, ...params: (string | number | null)[]) =>
      db.prepare(sql).all(...params) as T[],
    close: () => db.close(),
  }
}

/** In-memory database; `reset` just means the next open is empty again. */
export const memorySource = (): SqlSource & { opens: number } => ({
  opens: 0,
  open() {
    this.opens++
    return sqlDb(':memory:')
  },
  reset() {},
})
