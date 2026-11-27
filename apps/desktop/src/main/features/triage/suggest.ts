import type { RqSuggestion } from '../../../shared/api/triage'

const STOP = new Set(
  'about after also among between does from have into more most other over such than that their them then there these they this those through under using very what when where which while with within would your'.split(
    ' ',
  ),
)

/** Content words of a text keyed by a crude stem, so "mapping" and "maps" meet. */
function words(text: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const w of text.toLowerCase().match(/[a-z]{4,}/g) ?? [])
    if (!STOP.has(w) && !out.has(w.slice(0, 5))) out.set(w.slice(0, 5), w)
  return out
}

/** RQs whose wording overlaps the paper's title and abstract, best first (at most three). */
export function suggestRqs(
  paper: { title: string; abstract?: string },
  rqs: readonly { id: string; text: string }[],
): RqSuggestion[] {
  const text = words(`${paper.title} ${paper.abstract ?? ''}`)
  return rqs
    .map((rq) => {
      const terms = [...words(rq.text)]
      const shared = terms.filter(([stem]) => text.has(stem)).map(([, word]) => word)
      return { rq, shared, need: Math.min(2, terms.length) }
    })
    .filter((m) => m.shared.length > 0 && m.shared.length >= m.need)
    .sort((a, b) => b.shared.length - a.shared.length)
    .slice(0, 3)
    .map((m) => ({
      rq: m.rq.id,
      reason: `Shares ${m.shared
        .slice(0, 4)
        .map((w) => `"${w}"`)
        .join(', ')} with this question`,
    }))
}
