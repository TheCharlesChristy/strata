import { readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'

const file = (name: string) => join(app.getPath('userData'), name)

/** Reads a JSON file from userData, falling back when missing or unreadable. */
export async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file(name), 'utf8')) as T
  } catch {
    return fallback
  }
}

/** Atomic write (temp file + rename) so a crash never leaves half a file. */
export async function writeJson(name: string, value: unknown): Promise<void> {
  const tmp = `${file(name)}.tmp`
  await writeFile(tmp, JSON.stringify(value, null, 2))
  await rename(tmp, file(name))
}
