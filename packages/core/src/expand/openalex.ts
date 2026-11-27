import type { Author } from '../model/types'
import { shortOpenalexId, shortDoi, type Direction, type RelatedWork } from './rank'

/** Fetches a URL and returns its parsed JSON; injected so tests never touch the network. */
export type FetchJson = (url: string) => Promise<unknown>

const API = 'https://api.openalex.org'
const FIELDS = 'id,doi,title,publication_year,authorships,primary_location,referenced_works'

interface RawWork {
  id: string
  doi?: string | null
  title?: string | null
  publication_year?: number | null
  authorships?: { author?: { display_name?: string } }[]
  primary_location?: { source?: { display_name?: string } | null } | null
  referenced_works?: string[]
}

function author(name: string): Author {
  const parts = name.trim().split(/\s+/)
  return { family: parts.pop() ?? name, given: parts.join(' ') || undefined }
}

const toWork = (w: RawWork): RelatedWork => ({
  openalexId: shortOpenalexId(w.id),
  doi: w.doi ? shortDoi(w.doi) : undefined,
  title: w.title ?? 'Untitled',
  authors: (w.authorships ?? []).flatMap((a) =>
    a.author?.display_name ? [author(a.author.display_name)] : [],
  ),
  year: w.publication_year ?? undefined,
  venue: w.primary_location?.source?.display_name ?? undefined,
  references: (w.referenced_works ?? []).map(shortOpenalexId),
})

/** OpenAlex's polite pool: the contact email comes from user settings and may be empty. */
const url = (path: string, params: Record<string, string>, mailto: string) => {
  const all = mailto ? { ...params, mailto } : params
  const query = Object.entries(all).map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
  return `${API}${path}?${query.join('&')}`
}

async function list(fetchJson: FetchJson, params: Record<string, string>, mailto: string) {
  const body = (await fetchJson(
    url('/works', { ...params, select: FIELDS, 'per-page': '50' }, mailto),
  )) as { results?: RawWork[] }
  return (body.results ?? []).map(toWork)
}

/** References of a paper, or the works citing it (most cited first). `paper` needs an OpenAlex id or DOI. */
export async function fetchRelated(
  fetchJson: FetchJson,
  mailto: string,
  paper: { openalexId?: string; doi?: string },
  direction: Direction,
): Promise<RelatedWork[]> {
  const ref = paper.openalexId
    ? shortOpenalexId(paper.openalexId)
    : paper.doi
      ? `doi:https://doi.org/${shortDoi(paper.doi)}`
      : null
  if (!ref)
    throw new Error(
      'This paper has no DOI or OpenAlex id yet, so its citations cannot be looked up',
    )
  const self = (await fetchJson(
    url(`/works/${encodeURIComponent(ref)}`, { select: 'id,referenced_works' }, mailto),
  )) as RawWork
  if (direction === 'citedBy')
    return list(
      fetchJson,
      { filter: `cites:${shortOpenalexId(self.id)}`, sort: 'cited_by_count:desc' },
      mailto,
    )
  const ids = (self.referenced_works ?? []).slice(0, 50).map(shortOpenalexId)
  return ids.length ? list(fetchJson, { filter: `openalex:${ids.join('|')}` }, mailto) : []
}
