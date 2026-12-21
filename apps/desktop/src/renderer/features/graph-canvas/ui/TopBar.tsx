import { useId, useMemo, useState } from 'react'
import type { PaperStatus } from '@strata/core'
import { Menu } from '../../../lib/Menu'
import { setActiveLens, useActiveLens, useLenses } from '../../../registries/lenses'
import { useStore } from '../../../lib/store'
import { setColourBy, useColourBy, useGraph } from '../../../stores/graph'
import { useManifest } from '../../../stores/manifest'
import { selectNodes, useSelection } from '../../../stores/selection'
import { controller, groupBy, showAllLinks, statusFilter } from '../state'
import { groupingDimension } from '../model/lens'

const STATUSES: { value: PaperStatus | null; label: string }[] = [
  { value: null, label: 'All papers' },
  { value: 'read', label: 'Read' },
  { value: 'reading', label: 'Reading' },
  { value: 'to-read', label: 'To read' },
]

/** Jump-to-node search: type, arrow through matches, Enter selects and centres the node. */
function JumpSearch() {
  const { nodes } = useGraph()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const list = useId()
  const matches = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return needle ? nodes.filter((n) => n.label.toLowerCase().includes(needle)).slice(0, 8) : []
  }, [nodes, q])
  const go = (id: string) => {
    selectNodes([id])
    controller()?.focus(id)
    setQ('')
  }
  return (
    <div className="gc-search">
      <input
        id="graph-jump"
        type="search"
        role="combobox"
        aria-expanded={matches.length > 0}
        aria-controls={list}
        aria-label="Find on the map"
        placeholder="Find on the map"
        value={q}
        onChange={(e) => (setQ(e.target.value), setI(0))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') setI((x) => Math.min(x + 1, matches.length - 1))
          else if (e.key === 'ArrowUp') setI((x) => Math.max(x - 1, 0))
          else if (e.key === 'Enter' && matches[i]) go(matches[i]!.id)
          else if (e.key === 'Escape') {
            setQ('')
            e.currentTarget.blur()
          } else return
          e.preventDefault()
        }}
      />
      {matches.length > 0 && (
        <ul id={list} role="listbox" className="gc-results">
          {matches.map((n, k) => (
            <li key={n.id} role="option" aria-selected={k === i} onMouseDown={() => go(n.id)}>
              <span className="gc-kind">{n.kind}</span> {n.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** One quiet row above the map: which view, find a node, and the rest tucked under Options. */
export function TopBar() {
  const manifest = useManifest()
  const { projectId } = useSelection()
  const lenses = useLenses()
  const active = useActiveLens()
  const colourBy = useColourBy()
  const status = useStore(statusFilter)
  const allLinks = useStore(showAllLinks)
  const dimensions = manifest?.dimensions.filter((d) => d.projectId === projectId) ?? []
  const choices = dimensions.filter((d) => d.type === 'single' || d.type === 'multi')
  const grouping = useStore(groupBy) ?? undefined

  return (
    <header className="gc-bar">
      <div role="tablist" aria-label="View" className="seg">
        {lenses.map((l) => (
          <button
            key={l.id}
            role="tab"
            aria-selected={l.id === active}
            onClick={() => setActiveLens(l.id)}
          >
            {l.label}
          </button>
        ))}
      </div>
      <JumpSearch />
      <span className="grow" />
      <Menu label="Options" align="end" className="gc-options">
        {() => (
          <>
            <div className="menu-group">
              <span>Show papers</span>
              <select
                aria-label="Show papers"
                value={status ?? ''}
                onChange={(e) => statusFilter.set((e.target.value || null) as PaperStatus | null)}
              >
                {STATUSES.map((s) => (
                  <option key={s.label} value={s.value ?? ''}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="menu-group">
              <span>Colour papers by</span>
              <select
                aria-label="Colour papers by"
                value={colourBy ?? ''}
                onChange={(e) => setColourBy(e.target.value || undefined)}
              >
                <option value="">Default</option>
                <option value="rq">Research question</option>
                {choices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            {active === 'graph-dimension' && (
              <div className="menu-group">
                <span>Group by</span>
                <select
                  aria-label="Group by"
                  value={groupingDimension(dimensions, grouping ?? colourBy) ?? ''}
                  onChange={(e) => groupBy.set(e.target.value || null)}
                  disabled={!choices.length}
                >
                  {!choices.length && <option value="">No categories yet</option>}
                  {choices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <label className="menu-check">
              <input
                type="checkbox"
                checked={allLinks}
                onChange={(e) => showAllLinks.set(e.target.checked)}
              />
              Always show links
            </label>
          </>
        )}
      </Menu>
    </header>
  )
}
