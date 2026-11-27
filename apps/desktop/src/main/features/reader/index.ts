import { readFile } from 'node:fs/promises'
import type { Handlers } from '../../ipc'
import { attachmentFile } from '../../attachments'
import { session } from '../vault/session'

export const handlers: Handlers = {
  reader: {
    async pdf(paperId) {
      try {
        return new Uint8Array(await readFile(attachmentFile(session().info.path, paperId)))
      } catch {
        return null // no attachment, or an id that cannot name one
      }
    },
  },
}
