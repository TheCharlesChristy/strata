import type { NodePanelProps } from '../../registries/nodePanels'
import { useGraph } from '../../stores/graph'
import { useSelection } from '../../stores/selection'
import { useFetched } from './fetched'
import { Empty, Header, NodeItem, Section } from './parts'
import { entityId, links } from './summaries'

export function ConceptPanel({ node }: NodePanelProps) {
  const graph = useGraph()
  const { projectId } = useSelection()
  const id = entityId(node)
  const concepts = useFetched(
    () => (projectId ? window.strata.concepts.list(projectId) : Promise.resolve([])),
    `${projectId}:${node.id}`,
  )
  const body = concepts?.find((c) => c.id === id)?.body.trim()
  const all = links(graph, node.id, ['link'])
  const from = all.filter((l) => l.edge.target === node.id)
  const to = all.filter((l) => l.edge.source === node.id)

  return (
    <>
      <Header eyebrow="Concept" title={node.label} />
      <Section title="Note">
        {body ? <p className="gp-note">{body}</p> : <Empty>This note is empty.</Empty>}
      </Section>
      <Section title="Links to">
        {to.length ? (
          <ul className="gp-list">
            {to.map((l) => (
              <li key={l.node.id}>
                <NodeItem node={l.node} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Mention a paper, claim or concept as [[id]] to link it here.</Empty>
        )}
      </Section>
      <Section title="Backlinks">
        {from.length ? (
          <ul className="gp-list">
            {from.map((l) => (
              <li key={l.node.id}>
                <NodeItem node={l.node} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Nothing links to this concept yet.</Empty>
        )}
      </Section>
    </>
  )
}
