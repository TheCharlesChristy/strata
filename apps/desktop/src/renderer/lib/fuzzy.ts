/** Subsequence match score (higher is better); -1 when the query's letters do not occur in order. */
export function fuzzyScore(query: string, text: string): number {
  const t = text.toLowerCase()
  let score = 0
  let from = 0
  let prev = -2
  for (const ch of query.toLowerCase()) {
    if (ch === ' ') continue
    const at = t.indexOf(ch, from)
    if (at < 0) return -1
    score += at === prev + 1 ? 3 : 1
    if (at === 0 || /[\s\-_:/]/.test(t.charAt(at - 1))) score += 2
    prev = at
    from = at + 1
  }
  return score - t.length / 100
}

/** Items matching `query`, best first; an empty query keeps the given order. */
export function fuzzyFilter<T>(items: readonly T[], query: string, text: (item: T) => string): T[] {
  if (!query.trim()) return [...items]
  return items
    .map((item) => ({ item, score: fuzzyScore(query, text(item)) }))
    .filter((r) => r.score >= 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item)
}
