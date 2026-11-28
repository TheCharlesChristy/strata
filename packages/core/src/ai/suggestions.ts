import type { AiSuggestion, Dimension, Paper } from '../model/types'

/** A suggestion as a model writes it, before it is checked against the dimension. */
export interface RawSuggestion {
  dimensionId: string
  value: string
  quote: string
  page?: number | null
  reason: string
}

export type CheckedSuggestion = Omit<AiSuggestion, 'projectId' | 'model' | 'createdAt'>

/** Dimensions AI may fill: the project's dimensions that have no value for this paper yet, never long text. */
export function openDimensions(
  paper: Paper,
  projectId: string,
  dimensions: readonly Dimension[],
): Dimension[] {
  const values = paper.projects[projectId]?.values ?? {}
  return dimensions.filter(
    (d) => d.projectId === projectId && d.type !== 'longtext' && !(values[d.id]?.length ?? 0),
  )
}

/**
 * Keeps only suggestions that fit their dimension (known option ids or labels, real numbers, 1-5
 * ratings, yes/no) and turns them into typed values; anything malformed or unquoted is dropped
 * rather than shown. Single-choice dimensions keep their first suggestion only.
 */
export function checkSuggestions(
  raw: readonly RawSuggestion[],
  dimensions: readonly Dimension[],
): CheckedSuggestion[] {
  const out: CheckedSuggestion[] = []
  for (const s of raw) {
    const d = dimensions.find((x) => x.id === s.dimensionId)
    if (!d || !s.quote.trim()) continue
    if (d.type === 'single' && out.some((o) => o.dimensionId === d.id)) continue
    const base = {
      dimensionId: d.id,
      quote: s.quote.trim(),
      reason: s.reason.trim(),
      ...(s.page ? { page: s.page } : {}),
    }
    const text = String(s.value).trim()
    if (d.type === 'single' || d.type === 'multi') {
      const option = d.options.find(
        (o) => o.id === text || o.label.toLowerCase() === text.toLowerCase(),
      )
      if (option) out.push({ ...base, value: option.id, label: option.label })
    } else if (d.type === 'number' || d.type === 'quality') {
      const n = Number(text)
      if (text && Number.isFinite(n) && (d.type === 'number' || (n >= 1 && n <= 5)))
        out.push({ ...base, value: n, label: String(n) })
    } else if (d.type === 'yesno') {
      if (/^(yes|no)$/i.test(text))
        out.push({ ...base, value: /^yes$/i.test(text), label: text.toLowerCase() })
    } else if (text) out.push({ ...base, value: text, label: text })
  }
  return out
}

/** Stable key of a suggestion within a paper, used to accept or dismiss it. */
export const suggestionKey = (
  s: Pick<AiSuggestion, 'projectId' | 'dimensionId' | 'value'>,
): string => `${s.projectId}:${s.dimensionId}:${String(s.value)}`

/**
 * Stores fresh suggestions on a paper for one project: replaces that project's earlier pending
 * suggestions for the same dimensions and skips anything the paper already has as a value.
 */
export function mergeSuggestions(paper: Paper, fresh: readonly AiSuggestion[]): AiSuggestion[] {
  const values = (projectId: string, dim: string) => paper.projects[projectId]?.values[dim] ?? []
  const keep = (paper.aiSuggestions ?? []).filter(
    (old) => !fresh.some((f) => f.projectId === old.projectId && f.dimensionId === old.dimensionId),
  )
  const added = fresh.filter(
    (f) => !values(f.projectId, f.dimensionId).some((v) => v.value === f.value),
  )
  return [...keep, ...added]
}
