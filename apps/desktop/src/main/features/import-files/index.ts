import { randomUUID } from 'node:crypto'
import {
  applyImport,
  formatReferences,
  parseReferences,
  pdfMeta,
  planImport,
  type ImportRef,
} from '@strata/core'
import type { Handlers } from '../../ipc'
import type { StrataApi } from '../../../shared/api'
import { removeAttachment, writeAttachment } from '../../attachments'
import { session } from '../vault/session'
import { watchBibliography } from './bibliography'

/** Dropped PDFs wait here between `propose` and `apply`; the next `propose` replaces them. */
let stagedPdfs = new Map<string, Uint8Array>()

const library = async () => {
  const { index } = session()
  await index.idle()
  return index.entities('paper')
}

async function refsOf(file: { name: string; data: Uint8Array }): Promise<ImportRef[]> {
  if (/\.pdf$/i.test(file.name)) {
    const pdf = randomUUID()
    stagedPdfs.set(pdf, file.data)
    return [{ meta: pdfMeta(file.data, file.name), tags: [], pdf }]
  }
  if (!/\.(bib|bibtex|ris|json|txt)$/i.test(file.name)) throw new Error('Unsupported file type')
  return (await parseReferences(new TextDecoder().decode(file.data))).refs
}

export const importFiles: StrataApi['importFiles'] = {
  async propose(files) {
    stagedPdfs = new Map()
    const refs: ImportRef[] = []
    const errors: string[] = []
    for (const file of files) {
      try {
        refs.push(...(await refsOf(file)))
      } catch (err) {
        errors.push(`${file.name}: ${err instanceof Error ? err.message : String(err)}`)
      }
    }
    return { ...planImport(refs, await library()), errors }
  },

  async proposeRefs(refs) {
    return planImport(refs, await library())
  },

  /** Dropped PDFs are stored with the import as one undo step; a paper's existing PDF is never replaced. */
  async apply(projectId, decisions) {
    const { vault, history, info } = session()
    const pdfs = decisions.map(({ ref }) => (ref.pdf ? stagedPdfs.get(ref.pdf) : undefined))
    const stored = new Set<string>()
    const result = await applyImport(vault, history, projectId, decisions, undefined, {
      async do(ids) {
        for (const [i, bytes] of pdfs.entries())
          if (bytes && (await writeAttachment(info.path, ids[i]!, bytes))) stored.add(ids[i]!)
      },
      async undo() {
        for (const id of stored) await removeAttachment(info.path, id)
        stored.clear()
      },
    })
    stagedPdfs = new Map()
    return result
  },

  async format(ids, style) {
    const { vault } = session()
    const papers = await Promise.all(ids.map((id) => vault.read('paper', id)))
    return formatReferences(
      papers.filter((p) => p !== null),
      style,
    )
  },
}

export const handlers: Handlers = { importFiles }
export const setup = watchBibliography
