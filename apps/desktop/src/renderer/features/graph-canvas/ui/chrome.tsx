import type { NodeKind, VaultManifest } from '@strata/core'
import { useStore } from '../../../lib/store'
import { controller, showAllLinks } from '../state'
import { AI, CONCEPT, CONCEPT_BORDER, MUTED } from '../model/palette'
import type { LensSpec } from '../model/lens'
import { CLAIM } from '../model/visual'

interface LegendProps {
  manifest: VaultManifest | null
  projectId: string | null
  colourBy: string | undefined
  colours: ReadonlyMap<string, string>
  lens: LensSpec['kind']
  /** Node kinds drawn in this view, so the legend lists only what you can see. */
  kinds: ReadonlySet<NodeKind>
  ghosts: boolean
}

const AREA: Record<LensSpec['kind'], string | null> = {
  rq: 'Shaded area: the papers that inform a question',
  argument: 'Shaded area: the evidence for a claim',
  dimension: 'Shaded area: the papers with that value',
  citations: null,
}

/** Bottom-left: only what the current view uses, plus how to see links. */
export function Legend({
  manifest,
  projectId,
  colourBy,
  colours,
  lens,
  kinds,
  ghosts,
}: LegendProps) {
  const labels = new Map<string, string>()
  let title = 'Colour'
  if (manifest && projectId && colours.size) {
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
      {colours.size > 0 && lens !== 'dimension' && (
        <>
          <div className="gc-legend-title">{title}</div>
          <ul>
            {[...colours].map(([key, colour]) => (
              <li key={key}>
                <i className="gc-dot" style={{ background: colour }} /> {labels.get(key) ?? key}
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="gc-legend-title">Papers</div>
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
        {ghosts && (
          <li>
            <i className="gc-dot gc-ring gc-dashed" style={{ borderColor: AI }} /> Suggested
          </li>
        )}
      </ul>
      {kinds.has('claim') && (
        <>
          <div className="gc-legend-title">Claims</div>
          <ul>
            {Object.values(CLAIM).map((c) => (
              <li key={c.text}>
                <i className="gc-dot" style={{ background: c.colour }} /> {c.text}
              </li>
            ))}
          </ul>
        </>
      )}
      {kinds.has('concept') && (
        <ul>
          <li>
            <i
              className="gc-dot"
              style={{ background: CONCEPT, border: `1px solid ${CONCEPT_BORDER}` }}
            />{' '}
            Concept
          </li>
        </ul>
      )}
      {AREA[lens] && <p className="gc-legend-hint">{AREA[lens]}</p>}
      {lens === 'citations' ? (
        <p className="gc-legend-hint">
          Lines are citations. Bigger papers are cited more by papers in this project.
        </p>
      ) : (
        <p className="gc-legend-hint">Hover or select a node to see its links</p>
      )}
    </details>
  )
}

/** Bottom-right zoom and fit buttons, plus the "Show all links" switch. */
export function ZoomControls() {
  const all = useStore(showAllLinks)
  return (
    <div className="gc-zoom" role="group" aria-label="View controls">
      <button
        aria-pressed={all}
        title={all ? 'Showing all links (Ctrl+L)' : 'Links show on hover (Ctrl+L)'}
        onClick={() => showAllLinks.set(!all)}
        className="gc-links"
      >
        {all ? 'All links' : 'Links on hover'}
      </button>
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
