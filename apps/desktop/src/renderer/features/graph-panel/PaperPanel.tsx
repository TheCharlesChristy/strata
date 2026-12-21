import { Button } from '@strata/ui'
import { navigate } from '../../shell/router'
import type { NodePanelProps } from '../../registries/nodePanels'
import { Slot } from '../../registries/slots'
import { useGraph } from '../../stores/graph'
import { useManifest } from '../../stores/manifest'
import { openPaper, useSelection } from '../../stores/selection'
import { copyCitation } from '../../lib/citations'
import { edit } from '../../lib/edit'
import { setPaperStatus, STATUSES } from '../../lib/paperStatus'
import { useFetched } from './fetched'
import { Empty, Header, NodeItem, Quote, Section } from './parts'
import { entityId, links } from './summaries'

export function PaperPanel({ node }: NodePanelProps) {
  const graph = useGraph()
  const { projectId } = useSelection()
  const dimensions = useManifest()?.dimensions ?? []
  const id = entityId(node)
  const paper = useFetched(() => window.strata.papers.get(id), node.id)

  if (node.ghost)
    return (
      <>
        <Header eyebrow="Suggested paper" title={node.label}>
          {node.year && <p className="gp-meta">{node.year}</p>}
        </Header>
        <p className="gp-ai">
          Not in your library. It is linked to papers you already have; add it from the graph menu
          to keep it.
        </p>
      </>
    )

  const all = links(graph, node.id)
  const byDimension = dimensions
    .map((d) => ({
      d,
      items: all.filter((l) => l.edge.kind === 'value' && l.node.dimensionId === d.id),
    }))
    .filter((g) => g.items.length)
  const rqs = all.filter((l) => l.edge.kind === 'informs')
  const claims = all.filter((l) => l.node.kind === 'claim')
  const notes = paper?.notes.trim()
  const authors = paper?.authors.map((a) => a.family).join(', ')

  return (
    <>
      <Header eyebrow="Paper" title={node.label}>
        <p className="gp-meta">{[authors, node.year, paper?.venue].filter(Boolean).join(' · ')}</p>
        <div className="gp-segmented" role="group" aria-label="Reading status">
          {STATUSES.map((s) => (
            <button
              key={s.id}
              aria-pressed={node.status === s.id}
              disabled={!projectId}
              onClick={() =>
                projectId && node.status !== s.id && void setPaperStatus(id, projectId, s.id)
              }
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="row">
          <Button
            variant="primary"
            onClick={() => {
              openPaper(id)
              navigate('reader')
            }}
          >
            Open paper
          </Button>
          <Button variant="quiet" onClick={() => void copyCitation(id)}>
            Copy citation
          </Button>
        </div>
      </Header>

      <Section title="Research questions">
        {rqs.length ? (
          <ul className="gp-list">
            {rqs.map((l) => (
              <li key={l.node.id} className="gp-row">
                <NodeItem node={l.node} meta={l.edge.relevance} />
                <button
                  className="gp-x"
                  aria-label={`Unlink from ${l.node.label}`}
                  title="Unlink"
                  disabled={!projectId}
                  onClick={() =>
                    projectId &&
                    void edit('Unlink research question', () =>
                      window.strata.papers.unlinkRq(id, projectId, entityId(l.node)),
                    )
                  }
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Not linked to a research question yet. Review it to link one.</Empty>
        )}
      </Section>

      {byDimension.map(({ d, items }) => (
        <Section key={d.id} title={d.name}>
          <ul className="gp-list">
            {items.map((l) => (
              <li key={l.node.id}>
                <NodeItem node={l.node} />
                <Quote link={l} />
              </li>
            ))}
          </ul>
        </Section>
      ))}
      {!byDimension.length && (
        <Section title="Coding">
          <Empty>Nothing coded yet. Open the paper to code it.</Empty>
        </Section>
      )}

      <Slot name="paper.panel" paperId={id} projectId={projectId} />

      <Section title="Claims">
        {claims.length ? (
          <ul className="gp-list">
            {claims.map((l) => (
              <li key={l.node.id}>
                <NodeItem node={l.node} meta={l.edge.kind} />
                <Quote link={l} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No claims cite this paper yet.</Empty>
        )}
      </Section>

      <Section title="Notes">
        {notes ? (
          <p className="gp-notes">{notes}</p>
        ) : (
          <Empty>No notes yet. Open the paper to add some.</Empty>
        )}
      </Section>
    </>
  )
}
