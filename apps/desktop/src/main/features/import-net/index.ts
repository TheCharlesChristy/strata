import { mkdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createNetImporter, netFail, netOk, type LibraryPaper, type PaperPatch } from '@strata/core'
import type { StrataApi } from '../../../shared/api'
import type { PdfProgress } from '../../../shared/api/importNet'
import type { Handlers } from '../../ipc'
import { readJson } from '../../jsonStore'
import { session } from '../vault/session'
import { nodeNetEnv } from './env'

/** Contact email is read from settings.json per request so a change in Settings applies at once. */
let contactEmail = ''
const net = createNetImporter(nodeNetEnv, () => contactEmail)
const refreshEmail = async () =>
  void (contactEmail =
    (await readJson<{ contactEmail?: string }>('settings.json', {})).contactEmail?.trim() ?? '')

const downloads = new Map<string, PdfProgress>()

async function library(): Promise<LibraryPaper[]> {
  const { index } = session()
  await index.idle()
  return index.entities('paper')
}

/** Writes enrichment into the paper files. Not undoable: it only adds ids and links the user never typed. */
async function apply(patches: Record<string, PaperPatch>): Promise<number> {
  const { vault } = session()
  let updated = 0
  for (const [id, patch] of Object.entries(patches)) {
    const paper = await vault.read('paper', id)
    if (!paper) continue
    await vault.write('paper', { ...paper, ...patch })
    updated++
  }
  return updated
}

export const importNet: StrataApi['importNet'] = {
  async resolve(input) {
    await refreshEmail()
    return net.resolve(input)
  },
  async references(openalexId) {
    await refreshEmail()
    return net.references(openalexId)
  },
  async citedBy(openalexId) {
    await refreshEmail()
    return net.citedBy(openalexId)
  },

  async fetchPdf(paperId) {
    await refreshEmail()
    const { vault, info } = session()
    const paper = await vault.read('paper', paperId)
    if (!paper) return netFail('not-found', `No paper "${paperId}"`)
    if (downloads.has(paperId))
      return netFail('http', 'A download for this paper is already running')
    downloads.set(paperId, { received: 0, total: null })
    try {
      const found = await net.findPdf(paper)
      if (!found.ok) return found
      const res = await net.downloadPdf(found.value.url, (received, total) =>
        downloads.set(paperId, { received, total }),
      )
      if (!res.ok) return res
      const path = `attachments/${paperId}.pdf`
      const target = join(info.path, path)
      await mkdir(join(info.path, 'attachments'), { recursive: true })
      await writeFile(`${target}.part`, res.value)
      await rename(`${target}.part`, target)
      return netOk({ path })
    } finally {
      downloads.delete(paperId)
    }
  },
  pdfProgress: async (paperId) => downloads.get(paperId) ?? null,

  async enrich(paperId) {
    await refreshEmail()
    const all = await library()
    const target = all.find((p) => p.id === paperId)
    if (!target) return netFail('not-found', `No paper "${paperId}"`)
    const res = await net.enrich([target], all)
    return res.ok ? netOk({ changed: (await apply(res.value)) > 0 }) : res
  },
  async linkCitations() {
    await refreshEmail()
    const all = await library()
    const res = await net.enrich(all, all)
    return res.ok ? netOk({ updated: await apply(res.value) }) : res
  },
}

export const handlers: Handlers = { importNet }
