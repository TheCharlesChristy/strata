import type { NodePanelProps } from '../../registries/nodePanels'
import { useGraph } from '../../stores/graph'
import { Empty, Header, NodeItem, PaperList, Section, SplitBar, statusParts } from './parts'
import { isLibraryPaper, links, statusCounts, uncodedPapers } from './summaries'

/** Project summary: reading progress, coverage of each research question and papers still to code. */
export function ProjectPanel({ node }: NodePanelProps) {
  const graph = useGraph()
  const papers = graph.nodes.filter(isLibraryPaper)
  const counts = statusCounts(papers)
  const rqs = links(graph, node.id, ['contains']).filter((l) => l.node.kind === 'rq')
  const uncoded = uncodedPapers(graph)

  return (
    <>
      <Header eyebrow="Project" title={node.label}>
        <p className="gp-meta">
          {counts.read} of {papers.length} papers read
        </p>
      </Header>
      {papers.length === 0 ? (
        <Empty>No papers yet. Use + Add to import some, then triage them from the Inbox.</Empty>
      ) : (
        <Section title="Progress">
          <SplitBar parts={statusParts(counts)} label="Reading status" />
        </Section>
      )}
      <Section title="Research question coverage">
        {rqs.length ? (
          <ul className="gp-list">
            {rqs.map((l) => {
              const n = links(graph, l.node.id, ['informs']).filter((x) =>
                isLibraryPaper(x.node),
              ).length
              return (
                <li key={l.node.id}>
                  <NodeItem node={l.node} meta={`${n} ${n === 1 ? 'paper' : 'papers'}`}>
                    {l.node.thin && (
                      <span className="gp-badge" data-status="thin">
                        Thin
                      </span>
                    )}
                  </NodeItem>
                </li>
              )
            })}
          </ul>
        ) : (
          <Empty>No research questions yet. Add them in Project.</Empty>
        )}
      </Section>
      {papers.length > 0 && (
        <Section title={`Uncoded papers (${uncoded.length})`}>
          <PaperList papers={uncoded} empty="Every paper has at least one category value." />
        </Section>
      )}
    </>
  )
}
