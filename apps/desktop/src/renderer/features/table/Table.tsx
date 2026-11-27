import { useMemo, useState } from 'react'
import {
  filterRows,
  formatTable,
  sortRows,
  textTable,
  nid,
  type ExportFormat,
  type TableRow,
} from '@strata/core'
import { EmptyState } from '@strata/ui'
import { runCommand } from '../../commands/registry'
import { navigate } from '../../shell/router'
import { openPaper, selectNodes, useSelection } from '../../stores/selection'
import { toast } from '../../toasts/toasts'
import { Cell } from './Cell'
import { useTableData } from './useTableData'
import './table.css'

const FORMATS: { id: ExportFormat; label: string; ext: string; mime: string }[] = [
  { id: 'markdown', label: 'Markdown', ext: 'md', mime: 'text/markdown' },
  { id: 'latex', label: 'LaTeX', ext: 'tex', mime: 'application/x-tex' },
  { id: 'csv', label: 'CSV', ext: 'csv', mime: 'text/csv' },
]

function download(name: string, text: string, mime: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: mime }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

export function TableLens() {
  const data = useTableData()
  const { nodeIds } = useSelection()
  const [text, setText] = useState('')
  const [statuses, setStatuses] = useState<string[]>([])
  const [sort, setSort] = useState({ key: 'title', dir: 'asc' as 'asc' | 'desc' })
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set())
  const [format, setFormat] = useState<ExportFormat>('markdown')

  const table = data?.table
  const rows = useMemo(
    () => (table ? sortRows(table, filterRows(table, { text, statuses }), sort.key, sort.dir) : []),
    [table, text, statuses, sort],
  )

  if (!data || !table || !table.rows.length)
    return (
      <section className="route">
        <EmptyState
          title="No papers in the table yet"
          action={
            <button className="btn btn-primary" onClick={() => runCommand('add-paper')}>
              Add a paper
            </button>
          }
        >
          Every paper of the project becomes a row, with its status, research questions and
          dimension values editable in place.
        </EmptyState>
      </section>
    )

  const picked = rows.filter((r) => checked.has(r.id))
  const exported = picked.length ? picked : rows
  const fmt = FORMATS.find((f) => f.id === format)!
  const output = () => formatTable(textTable(table, exported), format)
  const scope = picked.length ? `${picked.length} selected` : `${rows.length} shown`

  const header = (key: string, label: string) => (
    <th
      key={key}
      aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
    >
      <button
        onClick={() =>
          setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }))
        }
      >
        {label}
        {sort.key === key && (sort.dir === 'asc' ? ' ↑' : ' ↓')}
      </button>
    </th>
  )

  const toggle = (id: string, on: boolean) =>
    setChecked((s) => {
      const next = new Set(s)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  const open = (r: TableRow) => {
    openPaper(r.id)
    navigate('reader')
  }

  return (
    <section className="table-lens">
      <div className="table-bar">
        <input
          type="search"
          placeholder="Filter papers"
          aria-label="Filter papers"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {table.axes[0]!.buckets.map((b) => (
          <button
            key={b.id}
            className="btn"
            aria-pressed={statuses.includes(b.id)}
            onClick={() =>
              setStatuses((s) => (s.includes(b.id) ? s.filter((x) => x !== b.id) : [...s, b.id]))
            }
          >
            {b.label}
          </button>
        ))}
        <span className="table-spacer" />
        <label>
          Export {scope}
          <select value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)}>
            {FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="btn"
          onClick={() =>
            void navigator.clipboard.writeText(output()).then(() => toast('Copied to clipboard'))
          }
        >
          Copy
        </button>
        <button
          className="btn"
          onClick={() => {
            download(`papers.${fmt.ext}`, output(), fmt.mime)
            toast(`Exported ${exported.length} papers as ${fmt.label}`)
          }}
        >
          Save
        </button>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Select all shown"
                  checked={picked.length === rows.length}
                  onChange={(e) =>
                    setChecked(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())
                  }
                />
              </th>
              {header('title', 'Title')}
              {header('authors', 'Authors')}
              {header('year', 'Year')}
              {table.axes.map((a) => header(a.id, a.label))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.id}
                tabIndex={0}
                aria-selected={nodeIds[0] === nid.paper(r.id)}
                onClick={() => selectNodes([nid.paper(r.id)])}
                onDoubleClick={() => open(r)}
                onKeyDown={(e) => e.target === e.currentTarget && e.key === 'Enter' && open(r)}
              >
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Select ${r.title}`}
                    checked={checked.has(r.id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => toggle(r.id, e.target.checked)}
                  />
                </td>
                <td className="col-title">{r.title}</td>
                <td>{r.authors}</td>
                <td>{r.year}</td>
                {table.axes.map((a) => (
                  <td key={a.id}>
                    <Cell
                      row={r}
                      axis={a}
                      dim={data.manifest.dimensions.find((d) => d.id === a.id)}
                      projectId={data.projectId}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="table-none">No paper matches the filter.</p>}
      </div>
      <p className="table-hint">
        Click a row to select it, double-click or press Enter to open it in the reader.
      </p>
    </section>
  )
}
