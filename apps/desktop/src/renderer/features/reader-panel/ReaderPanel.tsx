import { useEffect, useMemo, useState } from 'react'
import { nid, type Paper } from '@strata/core'
import { EmptyState } from '@strata/ui'
import { runCommand } from '../../commands/registry'
import { useRevision } from '../../lib/vault'
import { useGraph } from '../../stores/graph'
import { useManifest } from '../../stores/manifest'
import { selectNodes, useSelection } from '../../stores/selection'
import { setPaperStatus, STATUSES } from '../../lib/paperStatus'
import { allCodings } from './coding'
import { ChoiceButtons } from './ChoiceButtons'
import { NotesEditor } from './NotesEditor'

const CLAIM_BADGE = {
  consensus: { label: 'Consensus', bg: 'var(--read-bg)', fg: 'var(--read-fg)' },
  contested: { label: 'Contested', bg: 'var(--warn-bg)', fg: 'var(--warn-fg)' },
  'single-source': { label: 'Single source', bg: 'var(--toread-bg)', fg: 'var(--toread-fg)' },
} as const

function usePaper(paperId: string): Paper | null {
  const revision = useRevision()
  const [paper, setPaper] = useState<Paper | null>(null)
  useEffect(() => {
    let stale = false
    void window.strata.papers.get(paperId).then((p) => !stale && setPaper(p))
    return () => void (stale = true)
  }, [paperId, revision])
  return paper?.id === paperId ? paper : null
}

/** The reader has no panel for claims and concepts, so open them where they have one: the graph. */
function showInGraph(id: string): void {
  selectNodes([id])
  runCommand('graph.show-selection')
}

/** Reader side panel: status, notes, coding and claims of the open paper. */
export function ReaderPanel({ paperId }: { paperId: string }) {
  const { projectId } = useSelection()
  const paper = usePaper(paperId)
  const graph = useGraph()
  const manifest = useManifest()
  const codings = useMemo(
    () => (manifest && projectId ? allCodings(manifest, projectId) : []),
    [manifest, projectId],
  )
  const me = nid.paper(paperId)
  const claims = useMemo(() => {
    const byId = new Map(graph.nodes.map((n) => [n.id, n]))
    return graph.edges.flatMap((e) => {
      const node = e.source === me && e.target.startsWith('claim:') ? byId.get(e.target) : undefined
      return node ? [{ node, type: e.kind }] : []
    })
  }, [graph, me])

  if (!paper || !projectId)
    return (
      <aside className="rp">
        <EmptyState title="No paper open">Open a paper to see its notes and claims.</EmptyState>
      </aside>
    )

  const status = paper.projects[projectId]?.status ?? 'to-read'
  const authors = paper.authors.map((a) => a.family).join(', ')

  return (
    <aside className="rp" aria-label="Paper details">
      <header>
        <h2>{paper.title}</h2>
        <p className="rp-hint">{[authors, paper.year, paper.venue].filter(Boolean).join(' · ')}</p>
        <div className="rp-status" role="group" aria-label="Reading status">
          {STATUSES.map((s) => (
            <button
              key={s.id}
              data-status={s.id}
              aria-pressed={status === s.id}
              onClick={() => void setPaperStatus(paper.id, projectId, s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </header>

      <section aria-labelledby="rp-notes">
        <h3 id="rp-notes">Notes</h3>
        <NotesEditor
          key={paper.id}
          saved={paper.notes}
          save={(notes) => window.strata.papers.setNotes(paper.id, notes)}
        />
      </section>
      {codings.length === 0 && (
        <section aria-labelledby="rp-code">
          <h3 id="rp-code">Tags</h3>
          <p className="rp-hint">
            Add research questions or categories in Project, then tag papers here.
          </p>
        </section>
      )}
      {codings.map((coding) => (
        <section key={coding.id} aria-labelledby={`rp-code-${coding.id}`}>
          <h3 id={`rp-code-${coding.id}`}>{coding.name}</h3>
          <p className="rp-hint rp-ask">
            {coding.id === 'rq'
              ? 'Which questions does this paper help answer?'
              : coding.multi
                ? 'Pick all that apply.'
                : 'Pick one.'}
          </p>
          <ChoiceButtons paper={paper} projectId={projectId} coding={coding} />
        </section>
      ))}

      <section aria-labelledby="rp-claims">
        <h3 id="rp-claims">Claims</h3>
        {claims.length ? (
          <ul className="rp-claims">
            {claims.map(({ node, type }) => {
              const badge = node.claimStatus && CLAIM_BADGE[node.claimStatus]
              return (
                <li key={node.id}>
                  <button onClick={() => showInGraph(node.id)}>{node.label}</button>
                  <span className="rp-hint">{type}</span>
                  {badge && (
                    <span className="rp-badge" style={{ background: badge.bg, color: badge.fg }}>
                      {badge.label}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="rp-hint">No claims yet. Select text in the paper, then choose New claim.</p>
        )}
      </section>
    </aside>
  )
}
