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

export interface PdfTarget {
  doi?: string
  arxivId?: string
  openalexId?: string
}

const DOWNLOAD_TIMEOUT_MS = 120_000

/**
 * Finds a legal open-access PDF: arXiv directly; otherwise Unpaywall (needs the user's contact email,
 * so a missing one is a typed "needs-email" result for the UI to turn into a prompt), then OpenAlex.
 */
export async function findPdfSource(
  http: Http,
  openalex: OpenAlex,
  paper: PdfTarget,
  email: string,
): Promise<NetResult<PdfSource>> {
  if (paper.arxivId) return ok({ url: `https://arxiv.org/pdf/${paper.arxivId}`, source: 'arxiv' })
  const ref = paper.doi ? `doi:${paper.doi}` : paper.openalexId
  if (!ref) return fail('no-open-access', 'This paper has no DOI to look up')
  if (!email)
    return fail('needs-email', 'Set your contact email in Settings to look for open-access PDFs')

  if (paper.doi) {
    const res = await http.getJson<Unpaywall>(
      `https://api.unpaywall.org/v2/${encodeURI(paper.doi)}?email=${encodeURIComponent(email)}`,
    )
    if (res.ok) {
      const url =
        res.value.best_oa_location?.url_for_pdf ??
        res.value.oa_locations?.find((l) => l.url_for_pdf)?.url_for_pdf
      if (url) return ok({ url, source: 'unpaywall' })
    } else if (res.error.kind !== 'not-found') return res
  }
  const work = await openalex.work(ref)
  if (!work.ok)
    return work.error.kind === 'not-found'
      ? fail('no-open-access', 'No open-access copy found')
      : work
  const url = work.value.best_oa_location?.pdf_url
  return url ? ok({ url, source: 'openalex' }) : fail('no-open-access', 'No open-access copy found')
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
