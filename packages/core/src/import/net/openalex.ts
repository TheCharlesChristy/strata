import type { Http } from './http'
import { ok, type NetResult, type PaperMeta, type RelatedWork } from './types'

const API = 'https://api.openalex.org'
const LIST_FIELDS = 'id,doi,title,publication_year,authorships,primary_location,referenced_works'
/** References are fetched in one request; the rest are left out rather than paging for them. */
const MAX_REFERENCES = 50
const MAX_CITED_BY = 25

export interface OpenAlexWork {
  id: string
  doi?: string | null
  title?: string | null
  publication_year?: number | null
  type?: string | null
  authorships?: { author?: { display_name?: string } }[]
  primary_location?: { source?: { display_name?: string } | null } | null
  best_oa_location?: { pdf_url?: string | null } | null
  /** Every known copy (publisher, repositories, preprint servers); only some have a PDF link. */
  locations?: { pdf_url?: string | null }[]
  abstract_inverted_index?: Record<string, number[]> | null
  referenced_works?: string[]
}

/** "https://openalex.org/W123" -> "W123". */
export const shortId = (id: string) => id.replace(/^https?:\/\/openalex\.org\//, '')
const shortDoi = (doi?: string | null) => doi?.replace(/^https?:\/\/doi\.org\//, '').toLowerCase()

function abstractOf(index?: Record<string, number[]> | null): string | undefined {
  if (!index) return undefined
  const words: string[] = []
  for (const [word, positions] of Object.entries(index)) for (const p of positions) words[p] = word
  return words.join(' ') || undefined
}

const nameParts = (full: string) => {
  const i = full.lastIndexOf(' ')
  return i < 0 ? { family: full } : { family: full.slice(i + 1), given: full.slice(0, i) }
}

export function workToMeta(w: OpenAlexWork): PaperMeta {
  return {
    title: w.title ?? '',
    authors: (w.authorships ?? []).flatMap((a) =>
      a.author?.display_name ? [nameParts(a.author.display_name)] : [],
    ),
    year: w.publication_year ?? undefined,
    venue: w.primary_location?.source?.display_name ?? undefined,
    type: w.type ?? undefined,
    doi: shortDoi(w.doi),
    openalexId: shortId(w.id),
    abstract: abstractOf(w.abstract_inverted_index),
  }
}

function toRelated(w: OpenAlexWork): RelatedWork {
  return {
    openalexId: shortId(w.id),
    title: w.title ?? '(untitled)',
    year: w.publication_year ?? undefined,
    doi: shortDoi(w.doi),
    authors: (w.authorships ?? []).flatMap((a) =>
      a.author?.display_name ? [nameParts(a.author.display_name)] : [],
    ),
    venue: w.primary_location?.source?.display_name ?? undefined,
    references: (w.referenced_works ?? []).map(shortId),
  }
}

export interface OpenAlex {
  /** `ref` is a work id ("W123") or "doi:10.x/y". */
  work(ref: string): Promise<NetResult<OpenAlexWork>>
  /** `ref` is a work id ("W123") or "doi:10.x/y". */
  references(ref: string): Promise<NetResult<RelatedWork[]>>
  citedBy(ref: string): Promise<NetResult<RelatedWork[]>>
}

export function createOpenAlex(http: Http, email: () => string): OpenAlex {
  const url = (path: string, params: string) => {
    const mailto = email() ? `&mailto=${encodeURIComponent(email())}` : ''
    return `${API}/${path}?${params}${mailto}`
  }
  const list = async (params: string): Promise<NetResult<RelatedWork[]>> => {
    const res = await http.getJson<{ results: OpenAlexWork[] }>(
      url('works', `${params}&select=${LIST_FIELDS}`),
    )
    return res.ok ? ok(res.value.results.map(toRelated)) : res
  }
  const work: OpenAlex['work'] = (ref) =>
    http.getJson<OpenAlexWork>(url(`works/${encodeURI(ref)}`, ''))
  return {
    work,
    async references(ref) {
      const res = await http.getJson<{ referenced_works?: string[] }>(
        url(`works/${encodeURI(ref)}`, 'select=referenced_works'),
      )
      if (!res.ok) return res
      const ids = (res.value.referenced_works ?? []).slice(0, MAX_REFERENCES).map(shortId)
      return ids.length
        ? list(`filter=openalex:${ids.join('|')}&per-page=${MAX_REFERENCES}`)
        : ok([])
    },
    async citedBy(ref) {
      const self = await http.getJson<{ id: string }>(url(`works/${encodeURI(ref)}`, 'select=id'))
      if (!self.ok) return self
      const id = shortId(self.value.id)
      return list(`filter=cites:${id}&sort=cited_by_count:desc&per-page=${MAX_CITED_BY}`)
    },
  }
}
