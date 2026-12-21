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
import { Button, EmptyState } from '@strata/ui'
import { runCommand } from '../../commands/registry'
import { ExportControls } from '../../lib/ExportControls'
import { NodePanelHost } from '../../registries/nodePanels'
import { navigate } from '../../shell/router'
import { useInboxCount } from '../../stores/graph'
import { openPaper, selectNodes, useSelection } from '../../stores/selection'
import { Cell } from './Cell'
import { useTableData } from './useTableData'
import './papers.css'

const FILTERS = [
  { id: '', label: 'All' },
  { id: 'to-read', label: 'To read' },
  { id: 'reading', label: 'Reading' },
  { id: 'read', label: 'Read' },
] as const

/** The home screen: every paper of the project in one list you can search, filter and edit in place. */
export function PapersScreen() {
  const data = useTableData()
  const { projectId, nodeIds } = useSelection()
  const waiting = useInboxCount()
  const [text, setText] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState({ key: 'title', dir: 'asc' as 'asc' | 'desc' })

  const table = data?.table
  const rows = useMemo(
    () =>
      table
        ? sortRows(
            table,
            filterRows(table, { text, statuses: status ? [status] : [] }),
            sort.key,
            sort.dir,
          )
        : [],
    [table, text, status, sort],
  )

  if (!projectId) return null

  if (!data || !table || !table.rows.length)
    return (
      <section className="route">
        <EmptyState
          title="Add your first papers"
          action={
            <Button variant="primary" onClick={() => runCommand('add-paper')}>
              Add papers
            </Button>
          }
        >
          Paste a DOI or link, or drop PDFs and BibTeX files anywhere in this window.
        </EmptyState>
      </section>
    )

  const output = (format: ExportFormat) => formatTable(textTable(table, rows), format)
  const open = (r: TableRow) => {
    openPaper(r.id)
    navigate('reader')
  }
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

  return (
    <>
      <section className="papers">
        {waiting > 0 && (
          <div className="papers-review" role="status">
            <span>
              <strong>
                {waiting} new paper{waiting === 1 ? '' : 's'}
              </strong>{' '}
              waiting for a decision
            </span>
            <Button variant="primary" onClick={() => navigate('triage')}>
              Review
            </Button>
          </div>
        )}
        <div className="papers-bar">
          <input
            type="search"
            placeholder={`Search ${table.rows.length} papers`}
            aria-label="Filter papers"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="seg" role="group" aria-label="Reading status">
            {FILTERS.map((f) => (
              <button key={f.id} aria-pressed={status === f.id} onClick={() => setStatus(f.id)}>
                {f.label}
              </button>
            ))}
          </div>
          <span className="grow" />
          <Button onClick={() => navigate('get-pdfs')}>Get missing PDFs</Button>
          <ExportControls scope={`${rows.length} papers`} file="papers" output={output} />
        </div>
        <p className="papers-how">
          Click a paper to see its details. Double-click to read it. Click any cell to change it.
        </p>
        <div className="papers-scroll">
          <table>
            <thead>
              <tr>
                {header('title', 'Paper')}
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
                  <td className="col-title">
                    <span className="paper-title">{r.title}</span>
                    {(r.authors || r.year) && (
                      <span className="paper-by">
                        {[r.authors, r.year].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </td>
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
          {!rows.length && <p className="papers-none">No paper matches.</p>}
        </div>
      </section>
      <NodePanelHost />
    </>
  )
}
