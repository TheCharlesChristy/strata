import type { Dimension, Paper, ResearchQuestion } from '../model/types'

/** What table columns and matrix axes group papers by. */
export interface ViewInput {
  rqs: ResearchQuestion[]
  dimensions: Dimension[]
  papers: Paper[]
}

/** `status`, `rq`, or a dimension id. */
export type AxisId = string

export interface Bucket {
  id: string
  label: string
  colour?: string
}

export interface Axis {
  id: AxisId
  label: string
  buckets: Bucket[]
}

export const STATUS_BUCKETS: Bucket[] = [
  { id: 'to-read', label: 'To read' },
  { id: 'reading', label: 'Reading' },
  { id: 'read', label: 'Read' },
  { id: 'excluded', label: 'Excluded' },
]

const YESNO: Bucket[] = [
  { id: 'true', label: 'Yes' },
  { id: 'false', label: 'No' },
]

/** Papers of a project that are not archived, in input order. */
export const projectPapers = (papers: Paper[], projectId: string): Paper[] =>
  papers.filter((p) => p.projects[projectId] && !p.projects[projectId]!.archived)

/** Bucket keys a paper falls into on an axis (empty when it has no value there). */
export function paperKeys(paper: Paper, projectId: string, axis: AxisId): string[] {
  const data = paper.projects[projectId]
  if (!data) return []
  if (axis === 'status') return [data.status]
  if (axis === 'rq') return data.rqs.map((l) => l.rq)
  return (data.values[axis] ?? []).map((v) => String(v.value))
}

/** Status, RQ and dimension axes of a project; dimensions without fixed options list the values in use. */
export function axesOf(input: ViewInput, projectId: string): Axis[] {
  const papers = projectPapers(input.papers, projectId)
  const rqs = input.rqs.filter((q) => q.projectId === projectId).sort((a, b) => a.order - b.order)
  const dims = input.dimensions
    .filter((d) => d.projectId === projectId)
    .sort((a, b) => a.order - b.order)
  const dimBuckets = (d: Dimension): Bucket[] => {
    if (d.options.length) return d.options
    if (d.type === 'yesno') return YESNO
    const used = new Set(papers.flatMap((p) => paperKeys(p, projectId, d.id)))
    return [...used].sort().map((v) => ({ id: v, label: v }))
  }
  return [
    { id: 'status', label: 'Status', buckets: STATUS_BUCKETS },
    {
      id: 'rq',
      label: 'Research question',
      buckets: rqs.map((q) => ({ id: q.id, label: q.code })),
    },
    ...dims.map((d) => ({ id: d.id, label: d.name, buckets: dimBuckets(d) })),
  ]
}

/** Display label of a bucket key; unknown keys (a value whose option was deleted) show as they are. */
export const bucketLabel = (axis: Axis, key: string): string =>
  axis.buckets.find((b) => b.id === key)?.label ?? key
