import type { VaultManifest } from '@strata/core'
import { controller } from '../state'
import { AI, MUTED, NEUTRAL } from '../model/palette'

interface LegendProps {
  manifest: VaultManifest | null
  projectId: string | null
  colourBy: string | undefined
  colours: ReadonlyMap<string, string>
}

/** Bottom-left: what the colours mean (the colour-by values) and what the shapes mean. */
export function Legend({ manifest, projectId, colourBy, colours }: LegendProps) {
  const labels = new Map<string, string>()
  let title = 'Colour'
  if (manifest && projectId) {
    if (colourBy === 'rq') {
      title = 'Research question'
      for (const q of manifest.researchQuestions)
        if (q.projectId === projectId) labels.set(q.id, q.code)
    } else {
      const d = manifest.dimensions.find(
        (x) => x.projectId === projectId && (colourBy ? x.id === colourBy : x.colourByDefault),
      )
      title = d?.name ?? title
      d?.options.forEach((o) => labels.set(o.id, o.label))
    }
  }
  return (
    <details className="gc-legend" open>
      <summary>Legend</summary>
      <div className="gc-legend-title">{title}</div>
      <ul>
        {[...colours].map(([key, colour]) => (
          <li key={key}>
            <i className="gc-dot" style={{ background: colour }} /> {labels.get(key) ?? key}
          </li>
        ))}
        <li>
          <i className="gc-dot" style={{ background: NEUTRAL }} /> Not set
        </li>
      </ul>
      <div className="gc-legend-title">Shapes</div>
      <ul>
        <li>
          <i className="gc-dot" style={{ background: MUTED }} /> Read
        </li>
        <li>
          <i className="gc-dot" style={{ background: MUTED, opacity: 0.55 }} /> Reading
        </li>
        <li>
          <i className="gc-dot gc-ring" /> To read
        </li>
        <li>
          <i className="gc-dot gc-ring gc-dashed" style={{ borderColor: AI }} /> Suggested
        </li>
        <li>
          <i className="gc-diamond" /> Dimension value
        </li>
        <li>
          <i className="gc-tag" /> Claim
        </li>
        <li>
          <i className="gc-note" /> Concept
        </li>
      </ul>
    </details>
  )
}

/** Bottom-right zoom and fit buttons. */
export function ZoomControls() {
  return (
    <div className="gc-zoom" role="group" aria-label="Zoom">
      <button aria-label="Zoom in" title="Zoom in (+)" onClick={() => controller()?.zoomIn()}>
        +
      </button>
      <button aria-label="Zoom out" title="Zoom out (-)" onClick={() => controller()?.zoomOut()}>
        −
      </button>
      <button aria-label="Fit graph to window" title="Fit (0)" onClick={() => controller()?.fit()}>
        ⤢
      </button>
    </div>
  )
}
