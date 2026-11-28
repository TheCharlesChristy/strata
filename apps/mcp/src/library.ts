import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import {
  assertSafeId,
  parseManifest,
  Vault,
  VAULT_FILE,
  type Paper,
  type VaultManifest,
} from '@strata/core'
import { nodeFiles } from '@strata/node'
import { pdfPages } from './pdf'

/** What the tools need from a vault; the real one reads files fresh on every call. */
export interface Library {
  manifest(): Promise<VaultManifest>
  papers(): Promise<Paper[]>
  paper(id: string): Promise<Paper | null>
  update(id: string, change: (paper: Paper) => void): Promise<boolean>
  /** Text of pages `from`..`to` (1-based, inclusive) of the paper's PDF, or null when it has none. */
  pdf(id: string, from: number, to: number): Promise<{ pages: number; text: string[] } | null>
}

/**
 * Opens the vault folder the user gave. No watcher: every call reads the files again, so edits made
 * in the Strata app are always seen, and Strata's own watcher picks up what this process writes.
 */
export async function openLibrary(path: string): Promise<Library> {
  const files = nodeFiles(path)
  const vault = await Vault.open({ ...files, watch: () => () => {} }, { scheduleFlush: () => {} })
  return {
    async manifest() {
      const text = await files.readText(VAULT_FILE)
      if (text === null) throw new Error(`${path} is not a Strata vault (no ${VAULT_FILE})`)
      return parseManifest(text)
    },
    papers: () => vault.readAll('paper'),
    paper: (id) => vault.read('paper', assertSafeId(id)),
    update: (id, change) => vault.update('paper', assertSafeId(id), change),
    async pdf(id, from, to) {
      const file = join(path, 'attachments', `${assertSafeId(id)}.pdf`)
      if (!(await stat(file).catch(() => null))) return null
      return pdfPages(await readFile(file), from, to)
    },
  }
}
