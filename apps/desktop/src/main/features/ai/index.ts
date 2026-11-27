import { readFile, stat } from 'node:fs/promises'
import type { z } from 'zod'
import type { Paper } from '@strata/core'
import type { Handlers } from '../../ipc'
import type { StrataApi } from '../../../shared/api'
import { attachmentFile } from '../../attachments'
import { session } from '../vault/session'
import { client, extract, ping, summarise } from './claude'
import {
  openDimensions,
  paperBlocks,
  suggestTask,
  SuggestionsSchema,
  SUMMARY_TASK,
  toSuggestions,
} from './prompts'
import * as store from './store'

/** The API accepts PDFs up to 32 MB per request; larger ones fall back to title and abstract. */
const MAX_PDF = 30 * 1024 * 1024

async function pdfOf(paperId: string): Promise<Buffer | null> {
  const file = attachmentFile(session().info.path, paperId)
  const info = await stat(file).catch(() => null)
  return info && info.size <= MAX_PDF ? readFile(file) : null
}

async function paperOf(id: string): Promise<Paper> {
  const { index } = session()
  await index.idle()
  const paper = index.entities('paper').find((p) => p.id === id)
  if (!paper) throw new Error('That paper is no longer in the vault.')
  return paper
}

async function ready() {
  const creds = await store.credentials()
  if (!creds) throw new Error('Turn on AI and add an API key in Settings first.')
  return { c: client(creds.apiKey), model: creds.model }
}

export const ai: StrataApi['ai'] = {
  status: store.status,
  configure: store.configure,
  setKey: store.setKey,

  async test() {
    const { c, model } = await ready()
    return ping(c, model)
  },

  async summarise(paperId) {
    const { c, model } = await ready()
    const paper = await paperOf(paperId)
    const result = await summarise(c, model, paperBlocks(paper, await pdfOf(paperId)), SUMMARY_TASK)
    if (result.ok)
      await session().vault.update('paper', paperId, (p) => {
        p.aiSummary = { text: result.value, model, createdAt: new Date().toISOString() }
      })
    return result
  },

  async suggestValues(paperId, projectId) {
    const { c, model } = await ready()
    const paper = await paperOf(paperId)
    const open = openDimensions(paper, projectId, session().vault.manifest.dimensions)
    if (!open.length) return { ok: true, value: [] }
    const result = await extract<z.infer<typeof SuggestionsSchema>>(
      c,
      model,
      paperBlocks(paper, await pdfOf(paperId)),
      suggestTask(open),
      SuggestionsSchema,
    )
    return result.ok ? { ok: true, value: toSuggestions(result.value, open) } : result
  },
}

export const handlers: Handlers = { ai }
