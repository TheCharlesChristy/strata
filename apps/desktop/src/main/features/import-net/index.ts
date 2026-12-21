import { netFail, netOk, type LibraryPaper, type PaperPatch } from '@strata/core'
import type { StrataApi } from '../../../shared/api'
import type { PdfProgress } from '../../../shared/api/importNet'
import type { Handlers } from '../../ipc'
import { attachmentRel, writeAttachment } from '../../attachments'
import { session, type Session } from '../vault/session'
import { net, refreshEmail } from './net'

const downloads = new Map<string, PdfProgress>()

async function library(): Promise<LibraryPaper[]> {
  const { index } = session()
  await index.idle()
  return index.entities('paper')
}

/**
 * Writes enrichment into the paper files of the session the request started in, and nowhere else if
 * the user has switched vaults since. Not undoable: it only adds ids and links the user never typed.
 */
async function apply(started: Session, patches: Record<string, PaperPatch>): Promise<number> {
  if (session() !== started) return 0
  let updated = 0
  for (const [id, patch] of Object.entries(patches))
    if (await started.vault.update('paper', id, (p) => void Object.assign(p, patch))) updated++
  return updated
}

export const importNet: StrataApi['importNet'] = {
  async resolve(input) {
    await refreshEmail()
    return net.resolve(input)
  },
  async references(ref) {
    await refreshEmail()
    return net.references(ref)
  },
  async citedBy(ref) {
    await refreshEmail()
    return net.citedBy(ref)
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
      const found = await net.findPdfs(paper)
      if (!found.ok) return found
      const res = await net.downloadFirstPdf(found.value, (received, total) =>
        downloads.set(paperId, { received, total }),
      )
      if (!res.ok) return res
      await writeAttachment(info.path, paperId, res.value.bytes, true) // an explicit fetch replaces the old file
      return netOk({ path: attachmentRel(paperId) })
    } finally {
      downloads.delete(paperId)
    }
  },
  pdfProgress: async (paperId) => downloads.get(paperId) ?? null,

  async enrich(paperId) {
    await refreshEmail()
    const started = session()
    const all = await library()
    const target = all.find((p) => p.id === paperId)
    if (!target) return netFail('not-found', `No paper "${paperId}"`)
    const res = await net.enrich([target], all)
    return res.ok ? netOk({ changed: (await apply(started, res.value)) > 0 }) : res
  },
  async linkCitations() {
    await refreshEmail()
    const started = session()
    const all = await library()
    const res = await net.enrich(all, all)
    return res.ok ? netOk({ updated: await apply(started, res.value) }) : res
  },
}

export const handlers: Handlers = { importNet }
