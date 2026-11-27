import { axesOf, paperKeys, projectPapers, type AxisId, type Bucket, type ViewInput } from './axes'

export interface MatrixData {
  rows: Bucket[]
  cols: Bucket[]
  /** Paper ids per cell, indexed `[row][col]`; an empty cell is a gap. */
  cells: string[][][]
  /** Largest paper count in any cell, for the heatmap scale. */
  max: number
}

/** Papers per (row value, column value) pair; a paper with several values counts in each cell. */
export function buildMatrix(
  input: ViewInput,
  projectId: string,
  rowAxis: AxisId,
  colAxis: AxisId,
): MatrixData {
  const axes = axesOf(input, projectId)
  const rows = axes.find((a) => a.id === rowAxis)?.buckets ?? []
  const cols = axes.find((a) => a.id === colAxis)?.buckets ?? []
  const cells = rows.map(() => cols.map((): string[] => []))
  for (const p of projectPapers(input.papers, projectId)) {
    const cs = paperKeys(p, projectId, colAxis)
    for (const r of paperKeys(p, projectId, rowAxis)) {
      const ri = rows.findIndex((b) => b.id === r)
      if (ri < 0) continue
      for (const c of cs) {
        const ci = cols.findIndex((b) => b.id === c)
        if (ci >= 0) cells[ri]![ci]!.push(p.id)
      }
    }
  }
  return { rows, cols, cells, max: Math.max(0, ...cells.flat().map((c) => c.length)) }
}
