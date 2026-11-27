import type { Http } from './http'
import { fail, ok, type NetResult, type PaperMeta } from './types'

interface CrossrefWork {
  title?: string[]
  author?: { family?: string; given?: string; name?: string }[]
  issued?: { 'date-parts'?: (number | null)[][] }
  'container-title'?: string[]
  type?: string
  DOI?: string
  URL?: string
  abstract?: string
}

const stripTags = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export async function crossrefByDoi(
  http: Http,
  doi: string,
  email: string,
): Promise<NetResult<PaperMeta>> {
  const mailto = email ? `?mailto=${encodeURIComponent(email)}` : ''
  const res = await http.getJson<{ message: CrossrefWork }>(
    `https://api.crossref.org/works/${encodeURIComponent(doi)}${mailto}`,
  )
  if (!res.ok) return res
  const w = res.value.message
  const title = w.title?.[0]
  if (!title) return fail('invalid', 'Crossref has no title for this DOI')
  const abstract = w.abstract ? stripTags(w.abstract).replace(/^abstract\s*/i, '') : undefined
  return ok({
    title: stripTags(title),
    authors: (w.author ?? []).map((a) => ({ family: a.family ?? a.name ?? '', given: a.given })),
    year: w.issued?.['date-parts']?.[0]?.[0] ?? undefined,
    venue: w['container-title']?.[0],
    type: w.type,
    doi: (w.DOI ?? doi).toLowerCase(),
    url: w.URL,
    abstract,
  })
}
