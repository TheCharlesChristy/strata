import { BrowserWindow } from 'electron'
import { createHighlights, type Highlights } from '@strata/core'
import { CHANGE_CHANNEL, type StrataApi } from '../../../shared/api'
import type { Handlers } from '../../ipc'
import { nodeFiles } from '../vault/nodeFs'
import { session, type Session } from '../vault/session'

const stores = new WeakMap<Session, Highlights>()

function store(s: Session): Highlights {
  let h = stores.get(s)
  if (!h) stores.set(s, (h = createHighlights(nodeFiles(s.info.path), s.history)))
  return h
}

/** Highlight files are not vault entities, so tell windows the paper changed to make them re-read. */
const announce = (id: string) =>
  BrowserWindow.getAllWindows().forEach((w) =>
    w.webContents.send(CHANGE_CHANNEL, { kind: 'paper', id, op: 'upsert', origin: 'self' }),
  )

export const highlights: StrataApi['highlights'] = {
  list: (paperId) => store(session()).list(paperId),
  async add(h) {
    const id = await store(session()).add(h)
    announce(h.paperId)
    return id
  },
  async remove(paperId, id) {
    await store(session()).remove(paperId, id)
    announce(paperId)
  },
}

export const handlers: Handlers = { highlights }
