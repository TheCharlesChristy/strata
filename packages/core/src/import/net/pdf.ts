import { normTitle, titleSimilarity } from '../files/dedupe'
import { requestError, statusError, type Http } from './http'
import type { OpenAlex } from './openalex'
import { fail, ok, type NetEnv, type NetResult, type PdfSource } from './types'

interface UnpaywallLocation {
  url_for_pdf?: string | null
}
interface Unpaywall {
  best_oa_location?: UnpaywallLocation | null
  oa_locations?: UnpaywallLocation[]
}
interface SemanticScholar {
  openAccessPdf?: { url?: string | null } | null
  externalIds?: { ArXiv?: string | null } | null
}

export interface PdfTarget {
  doi?: string
  arxivId?: string
  openalexId?: string
  /** Used to find an arXiv copy of a paper that has no arXiv id. */
  title?: string
}

const DOWNLOAD_TIMEOUT_MS = 120_000
/** An arXiv title search hit must be this close to the paper's title. */
const ARXIV_TITLE_MATCH = 0.9

const arxivPdf = (id: string) => `https://arxiv.org/pdf/${id}`

/** Squashes whitespace and turns arXiv's XML entities back into text. */
const text = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

/** The arXiv id of a preprint with (almost) the same title, if there is one. */
async function arxivByTitle(http: Http, title: string): Promise<string | null> {
  const words = normTitle(title)
    .split(' ')
    .filter((w) => w.length > 2)
    .slice(0, 12)
  if (words.length < 3) return null
  const query = words.map((w) => `ti:${w}`).join('+AND+')
  const res = await http.get(
    `https://export.arxiv.org/api/query?search_query=${query}&max_results=5`,
  )
  if (!res.ok) return null
  for (const [, entry] of res.value.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const t = /<title>([\s\S]*?)<\/title>/.exec(entry!)?.[1]
    const id = /<id>https?:\/\/arxiv\.org\/abs\/([^<]+?)(?:v\d+)?<\/id>/.exec(entry!)?.[1]
    if (t && id && titleSimilarity(text(t), title) >= ARXIV_TITLE_MATCH) return id
  }
  return null
}

/**
 * Every legal open-access PDF link we can find for a paper, best first: arXiv by id; Unpaywall (all
 * of its copies); OpenAlex (best copy, then every location with a PDF); Semantic Scholar; and an
 * arXiv preprint with the same title. Unpaywall and OpenAlex need the user's contact email, so with
 * none the result is a typed "needs-email" unless the email-free sources found something.
 */
export async function findPdfSources(
  http: Http,
  openalex: OpenAlex,
  paper: PdfTarget,
  email: string,
): Promise<NetResult<PdfSource[]>> {
  const out: PdfSource[] = []
  const add = (url: string | null | undefined, source: PdfSource['source']) => {
    if (url && /^https?:\/\//i.test(url) && !out.some((s) => s.url === url))
      out.push({ url, source })
  }
  if (paper.arxivId) add(arxivPdf(paper.arxivId), 'arxiv')
  const ref = paper.doi ? `doi:${paper.doi}` : paper.openalexId
  if (!ref && !paper.title && !out.length)
    return fail('no-open-access', 'This paper has no DOI to look up')

  if (email && paper.doi) {
    const res = await http.getJson<Unpaywall>(
      `https://api.unpaywall.org/v2/${encodeURI(paper.doi)}?email=${encodeURIComponent(email)}`,
    )
    if (res.ok) {
      add(res.value.best_oa_location?.url_for_pdf, 'unpaywall')
      for (const l of res.value.oa_locations ?? []) add(l.url_for_pdf, 'unpaywall')
    } else if (res.error.kind !== 'not-found' && !out.length) return res
  }
  if (email && ref) {
    const work = await openalex.work(ref)
    if (work.ok) {
      add(work.value.best_oa_location?.pdf_url, 'openalex')
      for (const l of work.value.locations ?? []) add(l.pdf_url, 'openalex')
    } else if (work.error.kind !== 'not-found' && !out.length) return work
  }
  const s2ref = paper.doi ? `DOI:${paper.doi}` : paper.arxivId ? `ARXIV:${paper.arxivId}` : null
  if (s2ref) {
    const res = await http.getJson<SemanticScholar>(
      `https://api.semanticscholar.org/graph/v1/paper/${encodeURI(s2ref)}?fields=openAccessPdf,externalIds`,
    )
    if (res.ok) {
      add(res.value.openAccessPdf?.url, 'semanticscholar')
      const arxiv = res.value.externalIds?.ArXiv
      if (arxiv) add(arxivPdf(arxiv), 'arxiv')
    }
  }
  if (!out.some((s) => s.source.startsWith('arxiv')) && paper.title) {
    const id = await arxivByTitle(http, paper.title)
    if (id) add(arxivPdf(id), 'arxiv-title')
  }
  if (out.length) return ok(out)
  return email
    ? fail('no-open-access', 'No open-access copy found')
    : fail('needs-email', 'Set your contact email in Settings to look for open-access PDFs')
}

/** The best open-access PDF link (see `findPdfSources`). */
export async function findPdfSource(
  http: Http,
  openalex: OpenAlex,
  paper: PdfTarget,
  email: string,
): Promise<NetResult<PdfSource>> {
  const res = await findPdfSources(http, openalex, paper, email)
  return res.ok ? ok(res.value[0]!) : res
}

/**
 * Tries each link in turn and returns the first real PDF: many "PDF" links lead to a landing page
 * or a login wall, which `downloadPdf` rejects.
 */
export async function downloadFirstPdf(
  env: NetEnv,
  sources: readonly PdfSource[],
  onProgress: (received: number, total: number | null) => void,
): Promise<NetResult<{ bytes: Uint8Array; source: PdfSource }>> {
  let last: NetResult<never> = fail('no-open-access', 'No open-access copy found')
  for (const source of sources) {
    const res = await downloadPdf(env, source.url, onProgress)
    if (res.ok) return ok({ bytes: res.value, source })
    last = res
    if (res.error.kind === 'offline') break
  }
  return last
}

/** Downloads a PDF, reporting bytes as they arrive; rejects landing pages that are not PDFs. */
export async function downloadPdf(
  env: NetEnv,
  url: string,
  onProgress: (received: number, total: number | null) => void,
): Promise<NetResult<Uint8Array>> {
  try {
    const res = await env.fetch(url, { timeoutMs: DOWNLOAD_TIMEOUT_MS })
    if (!res.ok) return statusError(res.status, url)
    if (!res.body) return fail('invalid', 'The download had no content')
    const length = Number(res.headers.get('content-length'))
    const total = length > 0 ? length : null
    const chunks: Uint8Array[] = []
    let received = 0
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value!)
      received += value!.length
      onProgress(received, total)
    }
    const bytes = new Uint8Array(received)
    let at = 0
    for (const c of chunks) {
      bytes.set(c, at)
      at += c.length
    }
    const isPdf = String.fromCharCode(...bytes.slice(0, 4)) === '%PDF'
    return isPdf
      ? ok(bytes)
      : fail('invalid', 'The link did not lead to a PDF (it may need a login)')
  } catch (e) {
    return requestError(e)
  }
}
