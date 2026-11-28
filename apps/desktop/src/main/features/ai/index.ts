import { access, copyFile, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'
import type { z } from 'zod'
import {
  checkSuggestions,
  mergeSuggestions,
  openDimensions,
  suggestionKey,
  type Paper,
} from '@strata/core'
import type { Handlers } from '../../ipc'
import type { StrataApi } from '../../../shared/api'
import { attachmentFile } from '../../attachments'
import { openVault, session } from '../vault/session'
import { client, extract, ping, summarise } from './claude'
import { paperBlocks, suggestTask, SuggestionsSchema, SUMMARY_TASK } from './prompts'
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
    if (!open.length) return { ok: true, value: 0 }
    const result = await extract<z.infer<typeof SuggestionsSchema>>(
      c,
      model,
      paperBlocks(paper, await pdfOf(paperId)),
      suggestTask(open),
      SuggestionsSchema,
    )
    if (!result.ok) return result
    const createdAt = new Date().toISOString()
    const fresh = checkSuggestions(result.value.suggestions, open).map((s) => ({
      ...s,
      projectId,
      model,
      createdAt,
    }))
    await session().vault.update('paper', paperId, (p) => {
      p.aiSuggestions = mergeSuggestions(p, fresh)
    })
    return { ok: true, value: fresh.length }
  },

  async connector() {
    const vault = openVault()?.path ?? null
    if (app.isPackaged) {
      // Shipped as a resource and run by Strata's own Electron as plain Node, so Node.js need not
      // be installed. Copied to userData because an AppImage's resources move on every launch.
      const script = join(app.getPath('userData'), 'strata-mcp.mjs')
      await copyFile(join(process.resourcesPath, 'strata-mcp.mjs'), script)
      const command = process.env['APPIMAGE'] ?? process.execPath
      return { script, command, env: { ELECTRON_RUN_AS_NODE: '1' }, vault }
    }
    // In the repo it is built next to the desktop app (pnpm --filter @strata/mcp build).
    const script = join(app.getAppPath(), '..', 'mcp', 'dist', 'strata-mcp.mjs')
    const built = await access(script).then(
      () => true,
      () => false,
    )
    const env: Record<string, string> = {}
    return { script: built ? script : null, command: 'node', env, vault }
  },

  async dismissSuggestion(paperId, key) {
    await session().vault.update('paper', paperId, (p) => {
      const left = (p.aiSuggestions ?? []).filter((s) => suggestionKey(s) !== key)
      if (left.length) p.aiSuggestions = left
      else delete p.aiSuggestions
    })
  },
}

export const handlers: Handlers = { ai }
