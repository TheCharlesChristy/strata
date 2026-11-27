import type { NodePanelProps } from '../../registries/nodePanels'
import { useGraph } from '../../stores/graph'
import { useManifest } from '../../stores/manifest'
import { Header, NodeItem, PaperList, Section } from './parts'
import { isLibraryPaper, links } from './summaries'

/** A dimension value: its definition from the codebook and the papers coded with it. */
export function ValuePanel({ node }: NodePanelProps) {
  const graph = useGraph()
  const dimension = useManifest()?.dimensions.find((d) => d.id === node.dimensionId)
  const option = dimension?.options.find((o) => o.id === node.colourKey)
  const papers = links(graph, node.id, ['value'])
    .map((l) => l.node)
    .filter(isLibraryPaper)
  return (
    <>
      <Header eyebrow={dimension?.name ?? 'Value'} title={node.label}>
        {option?.definition && <p className="gp-meta">{option.definition}</p>}
        {option?.includeRule && <p className="gp-meta">Include when: {option.includeRule}</p>}
      </Header>
      <Section title={`Papers (${papers.length})`}>
        <PaperList
          papers={papers}
          empty="No papers have this value yet. Code a paper from the reader."
        />
      </Section>
    </>
  )
}

/** A dimension hub: its values with how many papers carry each. */
export function DimensionPanel({ node }: NodePanelProps) {
  const graph = useGraph()
  const dimension = useManifest()?.dimensions.find((d) => d.id === node.dimensionId)
  const values = links(graph, node.id, ['option'])
  return (
    <>
      <Header eyebrow="Dimension" title={node.label}>
        {dimension?.description && <p className="gp-meta">{dimension.description}</p>}
      </Header>
      <Section title="Values">
        <ul className="gp-list">
          {values.map((l) => (
            <li key={l.node.id}>
              <NodeItem node={l.node} meta={`${l.node.degree - 1} papers`} />
            </li>
          ))}
        </ul>
      </Section>
    </>
  )
}
