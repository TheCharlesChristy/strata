import { normaliseDoi, normTitle, titleSimilarity } from '../import/files/dedupe'
import type { Paper } from '../model/types'

/** A paper of the project that has no PDF yet, with why it sits where it does in the queue. */
export interface MissingPdf {
  id: string
  title: string
  year?: number
  doi?: string
  /** 0 is the most important: high relevance to a question, then medium, included in review, the rest. */
  priority: 0 | 1 | 2 | 3
  /** Short reason shown next to the paper, e.g. "High relevance to RQ1". */
  why: string
  /** Where the user can open the paper to get the PDF; null when the paper has no link at all. */
  page: string | null
}

/** What a downloaded PDF tells us about itself. */
export interface PdfClue {
  /** Title from the PDF's metadata, or the file name when it has none. */
  title: string
  doi?: string
  fileName: string
}

export interface PdfMatch {
  paperId: string
  by: 'doi' | 'title' | 'file name'
  /** 0..1; 1 for a DOI match. */
  score: number
}

/** Similar enough to be the same paper without asking. Lower than dedupe's 0.92: PDF titles are messier. */
const SURE = 0.85
/** The best title must beat the runner-up by this much, or we ask. */
const MARGIN = 0.1
/** A file name this long that a title starts with is a match (browsers and publishers cut long names). */
const MIN_PREFIX = 24

/** The page to open for a paper: its DOI, else its own link, else arXiv, else OpenAlex. */
export function paperPageUrl(
  p: Pick<Paper, 'doi' | 'url' | 'arxivId' | 'openalexId'>,
): string | null {
  const doi = normaliseDoi(p.doi)
  if (doi) return `https://doi.org/${doi}`
  if (p.url && /^https?:\/\//i.test(p.url)) return p.url
  if (p.arxivId) return `https://arxiv.org/abs/${p.arxivId}`
  if (p.openalexId) return `https://openalex.org/${p.openalexId.replace(/^.*\//, '')}`
  return null
}

function rank(
  p: Paper,
  projectId: string,
  rqCodes: ReadonlyMap<string, string>,
): Pick<MissingPdf, 'priority' | 'why'> {
  const data = p.projects[projectId]!
  for (const level of ['high', 'medium'] as const) {
    const rqs = data.rqs.filter((l) => l.relevance === level).map((l) => rqCodes.get(l.rq) ?? l.rq)
    if (rqs.length)
      return {
        priority: level === 'high' ? 0 : 1,
        why: `${level === 'high' ? 'High' : 'Medium'} relevance to ${rqs.join(', ')}`,
      }
  }
  if (data.triage?.decision === 'include') return { priority: 2, why: 'Included in review' }
  return { priority: 3, why: '' }
}

/**
 * The project's papers that have no PDF, most important first (then newest, then by title).
 * Excluded and archived papers are left out: nobody needs their PDF.
 */
export function missingPdfQueue(
  papers: readonly Paper[],
  projectId: string,
  hasPdf: (paperId: string) => boolean,
  rqCodes: ReadonlyMap<string, string> = new Map(),
): MissingPdf[] {
  return papers
    .filter((p) => {
      const data = p.projects[projectId]
      return (
        data &&
        !data.archived &&
        data.status !== 'excluded' &&
        data.triage?.decision !== 'exclude' &&
        !hasPdf(p.id)
      )
    })
    .map((p) => ({
      id: p.id,
      title: p.title,
      year: p.year,
      doi: p.doi,
      page: paperPageUrl(p),
      ...rank(p, projectId, rqCodes),
    }))
    .sort(
      (a, b) =>
        a.priority - b.priority || (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title),
    )
}

const fileTitle = (fileName: string) =>
  fileName
    .replace(/\.pdf$/i, '')
    .replace(/[_+.-]+/g, ' ')
    .replace(/\(\d+\)$/, '') // "paper (1).pdf" from a second download
    .trim()

/**
 * Which of `candidates` a downloaded PDF is, or null when we are not sure and must ask the user.
 * A DOI inside the PDF wins; then the PDF's title, then its file name, must clearly match one paper.
 */
export function matchPdf(
  clue: PdfClue,
  candidates: readonly Pick<Paper, 'id' | 'title' | 'doi'>[],
): PdfMatch | null {
  const doi = normaliseDoi(clue.doi)
  if (doi) {
    const hit = candidates.find((c) => normaliseDoi(c.doi) === doi)
    if (hit) return { paperId: hit.id, by: 'doi', score: 1 }
  }
  for (const [text, by] of [
    [clue.title, 'title'],
    [fileTitle(clue.fileName), 'file name'],
  ] as const) {
    const scored = candidates
      .map((c) => ({ id: c.id, score: score(text, c.title) }))
      .sort((a, b) => b.score - a.score)
    const [best, next] = scored
    if (best && best.score >= SURE && best.score - (next?.score ?? 0) >= MARGIN)
      return { paperId: best.id, by, score: best.score }
  }
  return null
}

function score(text: string, title: string): number {
  const a = normTitle(text)
  const b = normTitle(title)
  if (a.length >= MIN_PREFIX && b.startsWith(a)) return 0.95
  return titleSimilarity(text, title)
}
