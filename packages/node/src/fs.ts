import { watch } from 'node:fs'
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import type { VaultFs } from '@strata/core'

const isMissing = (err: unknown) => (err as NodeJS.ErrnoException).code === 'ENOENT'

/** File access on a real folder (no watcher). Writes go to a temp file first, then rename over the target. */
export function nodeFiles(root: string): Omit<VaultFs, 'watch'> {
  const abs = (path: string) => {
    const full = resolve(root, path)
    const rel = relative(root, full)
    if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel))
      throw new Error(`Path leaves the vault: ${path}`)
    return full
  }
  return {
    async readText(path) {
      try {
        return await readFile(abs(path), 'utf8')
      } catch (err) {
        if (isMissing(err)) return null
        throw err
      }
    },
    async writeText(path, text) {
      await mkdir(dirname(abs(path)), { recursive: true })
      const tmp = resolve(dirname(abs(path)), `.${basename(path)}.${randomUUID()}.tmp`)
      try {
        await writeFile(tmp, text)
        await rename(tmp, abs(path))
      } catch (err) {
        await rm(tmp, { force: true })
        throw err
      }
    },
    remove: (path) => rm(abs(path), { force: true }),
    async list(dir) {
      return readdir(abs(dir)).catch(() => [])
    },
  }
}

/** VaultFs on a real folder: the files plus a recursive watcher. */
export function nodeFs(root: string): VaultFs {
  return {
    ...nodeFiles(root),
    watch(onChange) {
      const watcher = watch(root, { recursive: true }, (_event, file) => {
        if (file) onChange(file.split('\\').join('/'))
      })
      watcher.on('error', () => {})
      return () => watcher.close()
    },
  }
}
