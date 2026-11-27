import type { Author, Paper } from '../../model/types'
import { arxivOf, normaliseDoi } from './dedupe'
import type { ImportRef } from './types'

/** The subset of CSL-JSON that Strata reads and writes. */
export interface CslItem {
  id?: string
  'citation-key'?: string
  type?: string
  title?: string
  author?: { family?: string; given?: string; literal?: string }[]
  issued?: { 'date-parts'?: (number | string)[][]; literal?: string }
  'container-title'?: string
  DOI?: string
  URL?: string
  abstract?: string
  keyword?: string
  categories?: string[]
}

/** citation-js is loaded on first use: it registers format plugins as a side effect and is large. */
const loadCitationJs = (() => {
  let loaded: Promise<typeof import('@citation-js/core')> | undefined
  return () =>
    (loaded ??= (async () => {
      const core = await import('@citation-js/core')
      await Promise.all([import('@citation-js/plugin-bibtex'), import('@citation-js/plugin-ris')])
      return core
    })())
})()

const clean = (s: string | undefined) => s?.replace(/\s+/g, ' ').trim() || undefined

function toAuthor(a: NonNullable<CslItem['author']>[number]): Author | null {
  const family = clean(a.family ?? a.literal)
  return family ? { family, given: clean(a.given) } : null
}

/** Converts a CSL item to a reference; null when it has no title. */
export function cslToRef(item: CslItem): ImportRef | null {
  const title = clean(item.title)
  if (!title) return null
  const year = Number(
    item.issued?.['date-parts']?.[0]?.[0] ?? /\d{4}/.exec(item.issued?.literal ?? '')?.[0],
  )
  const doi = normaliseDoi(item.DOI)
  const url = clean(item.URL)
  const tags = [...(item.keyword?.split(/[,;]/) ?? []), ...(item.categories ?? [])]
    .map((t) => t.trim())
    .filter(Boolean)
  return {
    meta: {
      title,
      authors: (item.author ?? []).map(toAuthor).filter((a): a is Author => !!a),
      year: year || undefined,
      venue: clean(item['container-title']),
      type: item.type,
      doi,
      arxivId: arxivOf({ doi, url }),
      url,
      abstract: clean(item.abstract),
    },
    tags: [...new Set(tags)],
  }
}

/**
 * Reads BibTeX, RIS or CSL-JSON text (the format is detected). Zotero exports are BibTeX or
 * CSL-JSON; their keywords/collections become tags. Entries without a title are counted in `skipped`.
 */
export async function parseReferences(
  text: string,
): Promise<{ refs: ImportRef[]; skipped: number }> {
  const { Cite } = await loadCitationJs()
  let items: CslItem[]
  try {
    items = new Cite(text).data as CslItem[]
  } catch {
    throw new Error('Not a BibTeX, RIS or CSL-JSON file')
  }
  const refs = items.flatMap((i) => cslToRef(i) ?? [])
  if (!refs.length && items.length === 0) throw new Error('No references found in this file')
  return { refs, skipped: items.length - refs.length }
}

export function paperToCsl(p: Paper): CslItem {
  return {
    id: p.id,
    'citation-key': p.id,
    type: p.type ?? 'article-journal',
    title: p.title,
    author: p.authors.map((a) => ({ family: a.family, given: a.given })),
    issued: p.year ? { 'date-parts': [[p.year]] } : undefined,
    'container-title': p.venue,
    DOI: p.doi,
    URL: p.url ?? (p.arxivId ? `https://arxiv.org/abs/${p.arxivId}` : undefined),
    abstract: p.abstract,
  }
}

/** The text of `project.bib` and `project.json` (CSL) for these papers; keys are the stable citekeys. */
export async function bibliography(
  papers: readonly Paper[],
): Promise<{ bib: string; json: string }> {
  const csl = papers.map(paperToCsl)
  const { Cite } = await loadCitationJs()
  return { bib: new Cite(csl).format('bibtex'), json: JSON.stringify(csl, null, 2) + '\n' }
}
