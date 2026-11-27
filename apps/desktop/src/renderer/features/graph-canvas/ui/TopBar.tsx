import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { PaperStatus } from '@strata/core'
import { Button } from '@strata/ui'
import { runCommand } from '../../../commands/registry'
import { setActiveLens, useActiveLens, useLenses } from '../../../registries/lenses'
import { useStore } from '../../../lib/store'
import { setColourBy, useColourBy, useGraph } from '../../../stores/graph'
import { useManifest } from '../../../stores/manifest'
import { selectNodes, setProject, useSelection } from '../../../stores/selection'
import { controller, groupBy, statusFilter } from '../state'
import { groupingDimension } from '../model/lens'

const STATUSES: { value: PaperStatus | null; label: string }[] = [
  { value: null, label: 'All' },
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
        aria-label="Jump to node"
        placeholder="Jump to node…  Ctrl+J"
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

/** Floating bar over the graph: project, jump search, lens tabs, status filter, colour-by, + Add. */
export function TopBar() {
  const manifest = useManifest()
  const { projectId } = useSelection()
  const lenses = useLenses()
  const active = useActiveLens()
  const colourBy = useColourBy()
  const status = useStore(statusFilter)
  const dimensions = manifest?.dimensions.filter((d) => d.projectId === projectId) ?? []
  const choices = dimensions.filter((d) => d.type === 'single' || d.type === 'multi')
  const grouping = useStore(groupBy) ?? undefined
  const bar = useBarHeight()

  return (
    <header className="gc-bar" ref={bar}>
      <select
        aria-label="Project"
        value={projectId ?? ''}
        onChange={(e) => setProject(e.target.value)}
        disabled={!manifest?.projects.length}
      >
        {!manifest?.projects.length && <option value="">No project</option>}
        {manifest?.projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}
          </option>
        ))}
      </select>
      <JumpSearch />
      <div role="tablist" aria-label="Lens" className="gc-seg">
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
      <div role="group" aria-label="Status filter" className="gc-seg">
        {STATUSES.map((s) => (
          <button
            key={s.label}
            aria-pressed={s.value === status}
            onClick={() => statusFilter.set(s.value)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {active === 'graph-dimension' && (
        <label className="gc-colour">
          Group by
          <select
            value={groupingDimension(dimensions, grouping ?? colourBy) ?? ''}
            onChange={(e) => groupBy.set(e.target.value || null)}
            disabled={!choices.length}
          >
            {!choices.length && <option value="">No choice dimensions yet</option>}
            {choices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="gc-colour">
        Colour by
        <select value={colourBy ?? ''} onChange={(e) => setColourBy(e.target.value || undefined)}>
          <option value="">Default</option>
          <option value="rq">Research question</option>
          {choices.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      <Button variant="primary" onClick={() => runCommand('add-paper')} title="Add paper">
        + Add
      </Button>
    </header>
  )
}

/** Publishes the bar's height as --gc-bar-h on the route, so lenses can start below it when it wraps. */
function useBarHeight() {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = ref.current
    const host = el?.parentElement
    if (!el || !host) return
    const ro = new ResizeObserver(() =>
      host.style.setProperty('--gc-bar-h', `${el.offsetHeight}px`),
    )
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return ref
}
