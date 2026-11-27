import type { VaultManifest } from '@strata/core'
import { dimensionsOf, rqsOf } from './model'

/** Small live sketch of how the project will look on the graph: project, RQs, dimension values. */
export function Preview({ manifest, projectId }: { manifest: VaultManifest; projectId: string }) {
  const project = manifest.projects.find((p) => p.id === projectId)!
  const rqs = rqsOf(manifest, projectId)
  const dims = dimensionsOf(manifest, projectId)
  return (
    <aside className="setup-preview" aria-label="Preview of the project graph">
      <h2>Preview</h2>
      <div className="pv-project">{project.title}</div>
      <div className="pv-rqs">
        {rqs.map((rq) => (
          <span key={rq.id} className="pv-rq">
            {rq.code}
          </span>
        ))}
        {rqs.length === 0 && <span className="pv-rq pv-thin">No questions yet</span>}
      </div>
      <div className="pv-dims">
        {dims.map((d) => (
          <div key={d.id} className="pv-dim">
            <span className="pv-diamond" aria-hidden="true" />
            <strong>{d.name}</strong>
            {d.colourByDefault && <small>colours papers</small>}
            <span className="pv-options">
              {d.options.map((o) => (
                <span key={o.id} className="pv-option">
                  <i style={{ background: o.colour }} aria-hidden="true" />
                  {o.label}
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
    </aside>
  )
}
