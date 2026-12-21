import type { Paper } from '../../model/types'
import { arxivById } from './arxiv'
import { crossrefByDoi } from './crossref'
import { createHttp, type HttpOptions } from './http'
import { parseIdentifier } from './ids'
import { createOpenAlex, shortId, workToMeta } from './openalex'
import { downloadFirstPdf, downloadPdf, findPdfSource, findPdfSources, type PdfTarget } from './pdf'
import {
  fail,
  ok,
  type NetEnv,
  type NetResult,
  type PaperMeta,
  type PdfSource,
  type RelatedWork,
} from './types'

/** Fields enrichment may add to a library paper; absent keys mean "no change". */
export type PaperPatch = Partial<Pick<Paper, 'openalexId' | 'doi' | 'abstract' | 'cites'>>

export type LibraryPaper = Pick<
  Paper,
  'id' | 'doi' | 'arxivId' | 'openalexId' | 'abstract' | 'cites'
>

/** Fills gaps in `primary` from `extra`; `primary` always wins. */
function merge(primary: PaperMeta, extra: PaperMeta): PaperMeta {
  const out: Record<string, unknown> = { ...extra }
  for (const [k, v] of Object.entries(primary))
    if (v !== undefined && !(Array.isArray(v) && !v.length)) out[k] = v
  return out as unknown as PaperMeta
}

/** Errors worth stopping a batch for; anything else only skips the one paper. */
const TRANSIENT = new Set(['offline', 'timeout', 'rate-limited'])

export interface NetImporter {
  /** DOI, arXiv id/URL or OpenAlex id/URL -> metadata ready for addPaper. */
  resolve(input: string): Promise<NetResult<PaperMeta>>
  /** Works this one cites (for "expand node" ghosts); `ref` is a work id ("W123") or "doi:10.x/y". */
  references(ref: string): Promise<NetResult<RelatedWork[]>>
  /** Works citing this one, most cited first. */
  citedBy(ref: string): Promise<NetResult<RelatedWork[]>>
  findPdf(paper: PdfTarget): Promise<NetResult<PdfSource>>
  /** Every open-access PDF link found, best first. */
  findPdfs(paper: PdfTarget): Promise<NetResult<PdfSource[]>>
  /** Downloads the first link that really is a PDF. */
  downloadFirstPdf(
    sources: readonly PdfSource[],
    onProgress: (received: number, total: number | null) => void,
  ): Promise<NetResult<{ bytes: Uint8Array; source: PdfSource }>>
  downloadPdf(
    url: string,
    onProgress: (received: number, total: number | null) => void,
  ): Promise<NetResult<Uint8Array>>
  /**
   * Looks up `targets` in OpenAlex and returns what to add per paper id: OpenAlex id, abstract, DOI and
   * `cites` (the library papers it references, matched by OpenAlex id).
   */
  enrich(
    targets: LibraryPaper[],
    library: LibraryPaper[],
  ): Promise<NetResult<Record<string, PaperPatch>>>
}

export function createNetImporter(
  env: NetEnv,
  email: () => string,
  httpOptions?: HttpOptions,
): NetImporter {
  const http = createHttp(env, httpOptions)
  const openalex = createOpenAlex(http, email)

  const oaRef = (p: Pick<Paper, 'doi' | 'arxivId' | 'openalexId'>) =>
    p.openalexId ?? (p.doi ? `doi:${p.doi}` : p.arxivId ? `doi:10.48550/arxiv.${p.arxivId}` : null)

  /** OpenAlex data is a bonus on top of the primary source: its failure never fails the import. */
  async function withOpenAlex(meta: PaperMeta, ref: string | null): Promise<PaperMeta> {
    const work = ref ? await openalex.work(ref) : null
    return work?.ok ? merge(meta, workToMeta(work.value)) : meta
  }

  return {
    async resolve(input) {
      const id = parseIdentifier(input)
      if (!id) return fail('invalid', 'Not a DOI, arXiv id or OpenAlex id')
      if (id.kind === 'arxiv') {
        const res = await arxivById(http, id.id)
        return res.ok ? ok(await withOpenAlex(res.value, `doi:10.48550/arxiv.${id.id}`)) : res
      }
      if (id.kind === 'doi') {
        const res = await crossrefByDoi(http, id.id, email())
        if (res.ok) return ok(await withOpenAlex(res.value, `doi:${id.id}`))
        if (res.error.kind !== 'not-found') return res
      }
      // OpenAlex ids, and DOIs Crossref does not know (e.g. DataCite): OpenAlex is the only source.
      const work = await openalex.work(id.kind === 'doi' ? `doi:${id.id}` : id.id)
      if (!work.ok) return work
      const meta = workToMeta(work.value)
      return meta.title ? ok(meta) : fail('invalid', 'OpenAlex has no title for this work')
    },
    references: openalex.references,
    citedBy: openalex.citedBy,
    findPdf: (paper) => findPdfSource(http, openalex, paper, email()),
    findPdfs: (paper) => findPdfSources(http, openalex, paper, email()),
    downloadPdf: (url, onProgress) => downloadPdf(env, url, onProgress),
    downloadFirstPdf: (sources, onProgress) => downloadFirstPdf(env, sources, onProgress),

    async enrich(targets, library) {
      const fetched: {
        paper: LibraryPaper
        openalexId: string
        doi?: string
        abstract?: string
        refs: string[]
      }[] = []
      for (const paper of targets) {
        const ref = oaRef(paper)
        if (!ref) continue
        const res = await openalex.work(ref)
        if (!res.ok) {
          if (TRANSIENT.has(res.error.kind)) return res
          continue
        }
        const meta = workToMeta(res.value)
        fetched.push({
          paper,
          openalexId: shortId(res.value.id),
          doi: meta.doi,
          abstract: meta.abstract,
          refs: (res.value.referenced_works ?? []).map(shortId),
        })
      }
      const byOpenAlex = new Map<string, string>()
      for (const p of library) if (p.openalexId) byOpenAlex.set(p.openalexId, p.id)
      for (const f of fetched) byOpenAlex.set(f.openalexId, f.paper.id)

      const patches: Record<string, PaperPatch> = {}
      for (const f of fetched) {
        const p = f.paper
        const cites = [...new Set(f.refs.flatMap((r) => byOpenAlex.get(r) ?? []))]
          .filter((id) => id !== p.id)
          .sort()
        const patch: PaperPatch = {}
        if (p.openalexId !== f.openalexId) patch.openalexId = f.openalexId
        if (!p.doi && f.doi) patch.doi = f.doi
        if (!p.abstract && f.abstract) patch.abstract = f.abstract
        if (cites.join() !== [...(p.cites ?? [])].sort().join()) patch.cites = cites
        if (Object.keys(patch).length) patches[p.id] = patch
      }
      return ok(patches)
    },
  }
}
