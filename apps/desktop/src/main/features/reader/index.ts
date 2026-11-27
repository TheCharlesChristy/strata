import { readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { Handlers } from '../../ipc'
import { session } from '../vault/session'

export const handlers: Handlers = {
  reader: {
    async pdf(paperId) {
      if (basename(paperId) !== paperId) return null
      try {
        return new Uint8Array(
          await readFile(join(session().info.path, 'attachments', `${paperId}.pdf`)),
        )
      } catch {
        return null
      }
    },
  },
}
