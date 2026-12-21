import { ascii } from '../../model/slug'
import type { PaperMeta } from '../net/types'

export const normaliseDoi = (doi: string | undefined): string | undefined => {
  const d = doi
    ?.trim()
    .replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:)/i, '')
    .toLowerCase()
  return d || undefined
}

/** The arXiv id of a paper, from its own field or an arXiv DOI / URL. */
export function arxivOf(meta: Pick<PaperMeta, 'arxivId' | 'doi' | 'url'>): string | undefined {
  const m =
    /10\.48550\/arxiv\.(.+)$/i.exec(meta.doi ?? '') ??
    /arxiv\.org\/(?:abs|pdf)\/([^\s?#]+?)(?:\.pdf)?$/i.exec(meta.url ?? '')
  return (meta.arxivId ?? m?.[1])?.toLowerCase().replace(/v\d+$/, '')
}

const PREPRINT_VENUE = /arxiv|biorxiv|medrxiv|ssrn|preprint/i

/** Preprints are replaced by the published version's metadata when both are known. */
export const isPreprint = (m: PaperMeta): boolean =>
  m.type === 'preprint' ||
  PREPRINT_VENUE.test(m.venue ?? '') ||
  /^10\.(48550|1101)\//.test(m.doi ?? '') ||
  (!m.doi && !m.venue && !!arxivOf(m))

export const normTitle = (title: string) =>
  ascii(title)
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

function bigrams(s: string): Map<string, number> {
  const out = new Map<string, number>()
  for (let i = 0; i < s.length - 1; i++)
    out.set(s.slice(i, i + 2), (out.get(s.slice(i, i + 2)) ?? 0) + 1)
  return out
}

/** Sørensen-Dice similarity of two titles after normalisation, 0..1. */
export function titleSimilarity(a: string, b: string): number {
  const x = normTitle(a)
  const y = normTitle(b)
  if (x === y) return x ? 1 : 0
  const by = bigrams(y)
  let shared = 0
  for (const [g, n] of bigrams(x)) shared += Math.min(n, by.get(g) ?? 0)
  return (2 * shared) / Math.max(1, x.length + y.length - 2)
}

const SIMILAR = 0.92

/** The first known paper that is the same work as `meta` (same identifier, or a near-identical title in the same year), with the reason. */
export function findDuplicate<T extends PaperMeta>(
  meta: PaperMeta,
  known: readonly T[],
): { paper: T; reason: string } | null {
  const doi = normaliseDoi(meta.doi)
  const arxiv = arxivOf(meta)
  for (const p of known) {
    if (doi && doi === normaliseDoi(p.doi)) return { paper: p, reason: 'Same DOI' }
    if (arxiv && arxiv === arxivOf(p)) return { paper: p, reason: 'Same arXiv id' }
    if (meta.openalexId && meta.openalexId === p.openalexId)
      return { paper: p, reason: 'Same OpenAlex id' }
  }
  const author = ascii(meta.authors[0]?.family ?? '')
  for (const p of known) {
    const yearOk =
      meta.year === undefined || p.year === undefined || Math.abs(meta.year - p.year) <= 1
    const authorOk = !author || !p.authors[0] || author === ascii(p.authors[0].family)
    if (yearOk && authorOk && titleSimilarity(meta.title, p.title) >= SIMILAR)
      return { paper: p, reason: 'Similar title and year' }
  }
  return null
}

const FIELDS = ['title', 'year', 'venue', 'type', 'doi', 'openalexId', 'url', 'abstract'] as const

/**
 * Merges `incoming` metadata into an existing paper. The published version wins over a preprint,
 * otherwise existing values win; gaps are filled from the other side. Id, notes, project data
 * (status, RQ links, codings) and citations are untouched.
 */
export function mergeMeta<T extends PaperMeta>(existing: T, incoming: PaperMeta): T {
  const incomingWins = isPreprint(existing) && !isPreprint(incoming)
  const [win, lose] = incomingWins ? [incoming, existing] : [existing, incoming]
  const merged: T = {
    ...existing,
    authors: win.authors.length ? win.authors : lose.authors,
    arxivId: arxivOf(win) ?? arxivOf(lose),
  }
  for (const f of FIELDS) (merged as unknown as Record<string, unknown>)[f] = win[f] ?? lose[f]
  return merged
}
