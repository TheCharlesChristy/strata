import type { ClaimStatus, EvidenceType } from '@strata/core'
import type { NodePanelProps } from '../../registries/nodePanels'
import { useGraph } from '../../stores/graph'
import { Empty, Header, NodeItem, Quote, Section } from './parts'
import { links } from './summaries'

const STATUS: Record<ClaimStatus, string> = {
  consensus: 'Consensus',
  contested: 'Contested',
  'single-source': 'Single source',
}

const GROUPS: readonly { type: EvidenceType; title: string }[] = [
  { type: 'supports', title: 'Supporting' },
  { type: 'opposes', title: 'Opposing' },
  { type: 'qualifies', title: 'Qualifying' },
]

export function ClaimPanel({ node }: NodePanelProps) {
  const graph = useGraph()
  const all = links(graph, node.id)
  const rqs = all.filter((l) => l.edge.kind === 'answers')
  const evidence = GROUPS.map((g) => ({ ...g, items: all.filter((l) => l.edge.kind === g.type) }))

  return (
    <>
      <Header eyebrow="Claim" title={node.label}>
        {node.claimStatus && (
          <span className="claim-badge" data-status={node.claimStatus}>
            {STATUS[node.claimStatus]}
          </span>
        )}
      </Header>
      {rqs.length > 0 && (
        <Section title="Answers">
          <ul className="gp-list">
            {rqs.map((l) => (
              <li key={l.node.id}>
                <NodeItem node={l.node} />
              </li>
            ))}
          </ul>
        </Section>
      )}
      {evidence.every((g) => !g.items.length) && (
        <Section title="Evidence">
          <Empty>
            No evidence yet. Highlight a passage in the reader and link it to this claim.
          </Empty>
        </Section>
      )}
      {evidence
        .filter((g) => g.items.length)
        .map((g) => (
          <Section key={g.type} title={`${g.title} (${g.items.length})`}>
            <ul className="gp-list">
              {g.items.map((l) => (
                <li key={l.node.id + (l.edge.evidence?.quote ?? '')}>
                  <NodeItem node={l.node} />
                  <Quote link={l} />
                </li>
              ))}
            </ul>
          </Section>
        ))}
    </>
  )
}
