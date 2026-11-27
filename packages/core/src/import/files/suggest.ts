import { STOPWORDS } from '../../model/citekey'
import { ascii } from '../../model/slug'
import type { ResearchQuestion } from '../../model/types'
import type { ImportRef } from './types'

const MIN_SHARED = 2

const keywords = (text: string): Set<string> =>
  new Set(
    (ascii(text).match(/[a-z]{4,}/g) ?? [])
      .filter((w) => !STOPWORDS.has(w))
      .map((w) => w.replace(/s$/, '')),
  )

/** Research questions sharing at least two keywords with the paper, best first, each with its reason. */
export function suggestRqs(ref: ImportRef, rqs: readonly ResearchQuestion[], max = 2) {
  const paper = keywords([ref.meta.title, ref.meta.abstract ?? '', ...ref.tags].join(' '))
  return rqs
    .map((rq) => ({ rq, shared: [...keywords(rq.text)].filter((w) => paper.has(w)) }))
    .filter((s) => s.shared.length >= MIN_SHARED)
    .sort((a, b) => b.shared.length - a.shared.length)
    .slice(0, max)
    .map(({ rq, shared }) => ({
      rqId: rq.id,
      rqCode: rq.code,
      reason: `Shares ${shared.map((w) => `"${w}"`).join(', ')} with ${rq.code}`,
    }))
}
