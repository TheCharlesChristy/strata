import { axesOf, bucketLabel, paperKeys, projectPapers, type Axis, type ViewInput } from './axes'

export interface TableRow {
  id: string
  title: string
  authors: string
  year: number | null
  /** Bucket keys per axis id (status, rq, dimensions). */
  keys: Record<string, string[]>
}

export interface TableData {
  axes: Axis[]
  rows: TableRow[]
}

export function buildTable(input: ViewInput, projectId: string): TableData {
  const axes = axesOf(input, projectId)
  const rows = projectPapers(input.papers, projectId).map((p) => ({
    id: p.id,
    title: p.title,
    authors: p.authors.map((a) => a.family).join(', '),
    year: p.year ?? null,
    keys: Object.fromEntries(axes.map((a) => [a.id, paperKeys(p, projectId, a.id)])),
  }))
  return { axes, rows }
}

/** Display text of a row's cell on an axis. */
export const cellText = (axis: Axis, row: TableRow): string =>
  (row.keys[axis.id] ?? []).map((k) => bucketLabel(axis, k)).join(', ')

export interface TableFilter {
  text: string
  /** Statuses to keep; empty keeps all. */
  statuses: string[]
}

export function filterRows(table: TableData, f: TableFilter): TableRow[] {
  const q = f.text.trim().toLowerCase()
  return table.rows.filter((r) => {
    if (f.statuses.length && !r.keys.status!.some((s) => f.statuses.includes(s))) return false
    if (!q) return true
    const hay = [r.title, r.authors, String(r.year ?? ''), ...table.axes.map((a) => cellText(a, r))]
    return hay.some((h) => h.toLowerCase().includes(q))
  })
}

/** `title`, `authors`, `year` or an axis id. */
export type SortKey = string

/** Sorts by a built-in column or an axis id; rows with nothing in the column go last either way. */
export function sortRows(
  table: TableData,
  rows: TableRow[],
  key: SortKey,
  dir: 'asc' | 'desc',
): TableRow[] {
  const axis = table.axes.find((a) => a.id === key)
  const value = (r: TableRow): string | number | null => {
    if (key === 'title' || key === 'authors') return r[key] || null
    if (key === 'year') return r.year
    return (axis && cellText(axis, r)) || null
  }
  const sign = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const x = value(a)
    const y = value(b)
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1
    return sign * (typeof x === 'number' ? x - (y as number) : x.localeCompare(String(y)))
  })
}
