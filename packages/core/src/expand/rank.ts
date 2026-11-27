import type { Author, Edge, Paper } from '../model/types'
import type { GhostPaper, GraphData } from '../graph/types'

export type Direction = 'references' | 'citedBy'

/** A work found on OpenAlex, with the works it cites. */
export interface RelatedWork {
  openalexId: string
  doi?: string
  title: string
  authors: Author[]
  year?: number
  venue?: string
  references: string[]
}

type LibraryPaper = Pick<Paper, 'id' | 'title' | 'openalexId' | 'doi'>

/** At most this many suggestions per expansion. */
export const MAX_GHOSTS = 12

export const shortOpenalexId = (id: string): string =>
  id.replace(/^https?:\/\/openalex\.org\//i, '')
export const shortDoi = (doi: string): string =>
  doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').toLowerCase()

/**
 * Ranks works around `source` by overlap with the library: how many library papers a work cites
 * (they share a topic). Works already in the library are dropped. Ghost id = the OpenAlex id.
 */
export function rankRelated(
  works: RelatedWork[],
  library: LibraryPaper[],
  source: LibraryPaper,
  direction: Direction,
): GhostPaper[] {
  const byOpenalex = new Map(
    library.flatMap((p) => (p.openalexId ? [[shortOpenalexId(p.openalexId), p.id] as const] : [])),
  )
  const dois = new Set(library.flatMap((p) => (p.doi ? [shortDoi(p.doi)] : [])))
  const relation = direction === 'references' ? 'Cited by' : 'Cites'
  return works
    .filter((w) => !byOpenalex.has(w.openalexId) && !(w.doi && dois.has(shortDoi(w.doi))))
    .map((w) => {
      const overlap = [
        ...new Set(w.references.flatMap((r) => byOpenalex.get(shortOpenalexId(r)) ?? [])),
      ].filter((id) => id !== source.id)
      const more = overlap.length
        ? ` and cites ${overlap.length} other ${overlap.length === 1 ? 'paper' : 'papers'} in your library`
        : ''
      return {
        ghost: {
          id: w.openalexId,
          title: w.title,
          year: w.year,
          reason: `${relation} "${source.title}"${more}`,
          links: [source.id, ...overlap],
        },
        score: overlap.length,
      }
    })
    .sort((a, b) => b.score - a.score || (b.ghost.year ?? 0) - (a.ghost.year ?? 0))
    .slice(0, MAX_GHOSTS)
    .map((r) => r.ghost)
}

/**
 * The transient graph layer for suggestions: dashed paper nodes plus suggested citation edges.
 * Edges point from the citing to the cited paper; `links[0]` is the paper that was expanded.
 */
export function ghostLayer(ghosts: GhostPaper[], direction: Direction): GraphData {
  const edges: Edge[] = ghosts.flatMap((g) =>
    g.links.map((l, i): Edge => {
      const ghost = `ghost:${g.id}`
      const paper = `paper:${l}`
      const ghostCites = i > 0 || direction === 'citedBy'
      return {
        source: ghostCites ? ghost : paper,
        target: ghostCites ? paper : ghost,
        kind: 'cites',
        status: 'suggested',
      }
    }),
  )
  return {
    nodes: ghosts.map((g) => ({
      id: `ghost:${g.id}`,
      kind: 'paper',
      label: g.title,
      year: g.year,
      degree: g.links.length,
      ghost: true,
    })),
    edges,
  }
}
