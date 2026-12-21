import { THIN_RQ_PAPERS } from '@strata/core'
import { Button } from '@strata/ui'
import { runCommand } from '../../commands/registry'
import type { NodePanelProps } from '../../registries/nodePanels'
import { useGraph } from '../../stores/graph'
import { useManifest } from '../../stores/manifest'
import { useSelection } from '../../stores/selection'
import {
  Empty,
  Header,
  mixParts,
  NodeItem,
  PaperList,
  Section,
  SplitBar,
  statusParts,
} from './parts'
import { isLibraryPaper, links, mixDimension, statusCounts, valueMix } from './summaries'

export function RqPanel({ node }: NodePanelProps) {
  const graph = useGraph()
  const { projectId } = useSelection()
  const dims = (useManifest()?.dimensions ?? []).filter((d) => d.projectId === projectId)
  const papers = links(graph, node.id, ['informs'])
    .map((l) => l.node)
    .filter(isLibraryPaper)
  const claims = links(graph, node.id, ['answers'])
  const dim = mixDimension(dims)

  return (
    <>
      <Header eyebrow="Research question" title={node.label}>
        <p className="gp-meta">
          {papers.length} {papers.length === 1 ? 'paper' : 'papers'}
        </p>
      </Header>
      {node.thin && (
        <p className="gp-warn" role="note">
          Thin coverage: {papers.length} of {THIN_RQ_PAPERS} papers. Search or import more papers
          for this question before drawing conclusions.
        </p>
      )}
      {papers.length > 0 && (
        <Section title="Status">
          <SplitBar parts={statusParts(statusCounts(papers))} label="Reading status" />
        </Section>
      )}
      {dim && papers.length > 0 && (
        <Section title={`${dim.name} mix`}>
          <SplitBar parts={mixParts(valueMix(graph, papers, dim), dim)} label={dim.name} />
        </Section>
      )}
      <Section title="Papers">
        <PaperList
          papers={papers}
          empty="No papers answer this question yet. Review new papers to link them here."
        />
      </Section>
      <Section title="Claims">
        {claims.length ? (
          <ul className="gp-list">
            {claims.map((l) => (
              <li key={l.node.id}>
                <NodeItem node={l.node} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No claims answer this question yet.</Empty>
        )}
        <Button onClick={() => runCommand('claim.new')}>New claim</Button>
      </Section>
    </>
  )
}
