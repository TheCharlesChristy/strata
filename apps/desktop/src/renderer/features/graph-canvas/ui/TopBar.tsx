import { setActiveLens, useActiveLens, useLenses } from '../../../registries/lenses'

/** The one control above the map: how to arrange the papers. */
export function TopBar() {
  const lenses = useLenses()
  const active = useActiveLens()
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
    </header>
  )
}
