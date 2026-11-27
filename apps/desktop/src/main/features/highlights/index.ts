import { BrowserWindow } from 'electron'
import { createHighlights, type Highlights } from '@strata/core'
import { CHANGE_CHANNEL, type StrataApi } from '../../../shared/api'
import type { Handlers } from '../../ipc'
import { nodeFiles } from '../vault/nodeFs'
import { session, type Session } from '../vault/session'

const stores = new WeakMap<Session, Highlights>()

/** Highlight files are not vault entities, so tell windows the paper changed to make them re-read. */
const announce = (id: string) =>
  BrowserWindow.getAllWindows().forEach((w) =>
    w.webContents.send(CHANGE_CHANNEL, { kind: 'paper', id, op: 'upsert', origin: 'self' }),
  )

function store(s: Session): Highlights {
  let h = stores.get(s)
  if (!h)
    stores.set(s, (h = createHighlights(nodeFiles(s.info.path), s.history, undefined, announce)))
  return h
}

export const highlights: StrataApi['highlights'] = {
  list: (paperId) => store(session()).list(paperId),
  add: (h) => store(session()).add(h),
  remove: (paperId, id) => store(session()).remove(paperId, id),
}

export const handlers: Handlers = { highlights }
