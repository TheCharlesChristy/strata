import { useEffect, useMemo, useState } from 'react'
import { axesOf, buildMatrix, formatTable, type ExportFormat, type MatrixData } from '@strata/core'
import { EmptyState } from '@strata/ui'
import { runCommand } from '../../commands/registry'
import { ExportControls } from '../../lib/ExportControls'
import { navigate } from '../../shell/router'
import { openPaper } from '../../stores/selection'
import { useMatrixInput } from './useMatrixInput'
import './matrix.css'

const matrixText = (m: MatrixData, format: ExportFormat) =>
  formatTable(
    {
      headers: ['', ...m.cols.map((c) => c.label)],
      body: m.rows.map((r, ri) => [
        r.label,
        ...m.cols.map((_, ci) => String(m.cells[ri]![ci]!.length)),
      ]),
    },
    format,
  )

export function MatrixLens() {
  const data = useMatrixInput()
  const [rowAxis, setRowAxis] = useState('rq')
  const [colAxis, setColAxis] = useState<string | null>(null)
  const [cell, setCell] = useState<[number, number] | null>(null)

  const axes = useMemo(() => (data ? axesOf(data.input, data.projectId) : []), [data])
  const col = colAxis ?? axes[2]?.id ?? 'status'
  const matrix = useMemo(
    () => (data ? buildMatrix(data.input, data.projectId, rowAxis, col) : null),
    [data, rowAxis, col],
  )

  // A selected cell can outlive its data (undo, external edit): drop it when the matrix changes.
  useEffect(() => setCell(null), [matrix])

  if (!data || !matrix || !data.input.papers.length)
    return (
      <section className="route">
        <EmptyState
          title="Nothing to compare yet"
          action={
            <button className="btn btn-primary" onClick={() => runCommand('add-paper')}>
              Add a paper
            </button>
          }
        >
          The matrix counts papers for every pair of research question or dimension values, and
          shows the gaps worth filling.
        </EmptyState>
      </section>
    )

  const pick = (set: (id: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    set(e.target.value)
    setCell(null)
  }
  const axisSelect = (label: string, value: string, set: (id: string) => void) => (
    <label>
      {label}
      <select value={value} onChange={pick(set)}>
        {axes.map((a) => (
          <option key={a.id} value={a.id}>
            {a.label}
          </option>
        ))}
      </select>
    </label>
  )
  const ids = cell ? matrix.cells[cell[0]]?.[cell[1]] : undefined
  const row = cell && matrix.rows[cell[0]]
  const col2 = cell && matrix.cols[cell[1]]
  const papers =
    row && col2 ? ids?.flatMap((id) => data.input.papers.find((p) => p.id === id) ?? []) : undefined

  return (
    <section className="matrix-lens">
      <div className="matrix-bar">
        {axisSelect('Rows', rowAxis, setRowAxis)}
        {axisSelect('Columns', col, setColAxis)}
        <ExportControls
          scope={`${matrix.rows.length}×${matrix.cols.length} counts`}
          file="matrix"
          output={(format) => matrixText(matrix, format)}
        />
      </div>
      {!matrix.rows.length || !matrix.cols.length ? (
        <p className="matrix-note">
          This axis has no values yet. Add research questions or dimension options in Setup.
        </p>
      ) : (
        <div className="matrix-scroll">
          <table>
            <thead>
              <tr>
                <td />
                {matrix.cols.map((c) => (
                  <th key={c.id}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.rows.map((r, ri) => (
                <tr key={r.id}>
                  <th>{r.label}</th>
                  {matrix.cols.map((c, ci) => {
                    const n = matrix.cells[ri]![ci]!.length
                    // Darkest cell gets full accent with white text; the rest stay light enough for dark text (>= 4.5:1).
                    const top = n === matrix.max
                    const heat = top ? 100 : Math.round(15 + (45 * n) / matrix.max)
                    return (
                      <td key={c.id}>
                        <button
                          className={n ? 'cell' : 'cell gap'}
                          style={n ? { ['--heat' as string]: `${heat}%` } : undefined}
                          data-strong={(n > 0 && top) || undefined}
                          aria-pressed={cell?.[0] === ri && cell[1] === ci}
                          aria-label={`${r.label}, ${c.label}: ${n} papers`}
                          onClick={() => setCell([ri, ci])}
                        >
                          {n || 'gap'}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {papers ? (
        <div className="matrix-papers">
          <h2>
            {row!.label} / {col2!.label}
          </h2>
          {papers.length ? (
            <ul>
              {papers.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => {
                      openPaper(p.id)
                      navigate('reader')
                    }}
                  >
                    {p.title}
                  </button>
                  <span>{p.year}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="matrix-note">
              A gap: no paper covers this combination yet. Search or import papers to fill it.
            </p>
          )}
        </div>
      ) : (
        <p className="matrix-note">Select a cell to list its papers.</p>
      )}
    </section>
  )
}
