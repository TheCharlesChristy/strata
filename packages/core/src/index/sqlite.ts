export type SqlValue = string | number | null

/** The small slice of SQLite the index uses (synchronous, FTS5 enabled). Main adapts node:sqlite to it. */
export interface SqlDb {
  exec(sql: string): void
  run(sql: string, ...params: SqlValue[]): void
  all<T>(sql: string, ...params: SqlValue[]): T[]
  close(): void
}

/** Opens (creating if needed) the index database, and deletes it when it must start over. */
export interface SqlSource {
  open(): SqlDb
  reset(): void | Promise<void>
}
