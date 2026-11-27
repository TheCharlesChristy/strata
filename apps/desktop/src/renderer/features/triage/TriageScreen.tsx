import { useEffect, useState } from 'react'
import { Button, EmptyState } from '@strata/ui'
import { runCommand } from '../../commands/registry'
import { EXCLUDE_REASONS } from '../../lib/ExcludeReason'
import { undo } from '../../lib/history'
import { toast } from '../../toasts/toasts'
import { navigate } from '../../shell/router'
import { useSelection } from '../../stores/selection'
import { useManifest } from '../../stores/manifest'
import { decide, toggleLink } from './decide'
import { PaperCard } from './PaperCard'
import { useQueue } from './useQueue'

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

export function TriageScreen() {
  const { projectId } = useSelection()
  const manifest = useManifest()
  const { current, total, done, patch, defer } = useQueue(projectId)
  const [excluding, setExcluding] = useState(false)
  const [criteria, setCriteria] = useState(false)

  const project = manifest?.projects.find((p) => p.id === projectId)
  const rqs = (manifest?.researchQuestions ?? [])
    .filter((q) => q.projectId === projectId)
    .sort((a, b) => a.order - b.order)

  const run = (work: Promise<void>) => work.catch((e: unknown) => toast(String(e)))

  const choose = (decision: 'include' | 'exclude' | 'maybe', reason?: string) => {
    if (!current || !projectId) return
    setExcluding(false)
    void run(
      decide(current.id, projectId, decision, reason).then(() => patch(current.id, { decision })),
    )
  }
  const toggle = (index: number) => {
    const rq = rqs[index]
    if (!current || !projectId || !rq) return
    const linked = current.linked.includes(rq.id)
    void run(
      toggleLink(current.id, projectId, rq.id, linked).then(() =>
        patch(current.id, {
          linked: linked ? current.linked.filter((id) => id !== rq.id) : [...current.linked, rq.id],
        }),
      ),
    )
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTyping(e.target)) return
      const key = e.key.toLowerCase()
      const digit = /^[1-9]$/.test(key) ? Number(key) - 1 : -1
      if (excluding) {
        if (key === 'escape' || key === 'x') setExcluding(false)
        else if (EXCLUDE_REASONS[digit]) choose('exclude', EXCLUDE_REASONS[digit])
        else return
      } else if (key === 'z') void undo()
      else if (!current) return
      else if (key === 'i') choose('include')
      else if (key === 'm') choose('maybe')
      else if (key === 'x') setExcluding(true)
      else if (key === 'arrowright') defer()
      else if (digit >= 0) toggle(digit)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!projectId)
    return (
      <section className="route">
        <EmptyState
          title="No project yet"
          action={
            <Button variant="primary" onClick={() => navigate('setup')}>
              Open Setup
            </Button>
          }
        >
          Create a project and its research questions, then papers you add can be triaged here.
        </EmptyState>
      </section>
    )

  if (!current)
    return (
      <section className="route">
        <EmptyState
          title={total ? 'All caught up' : 'Inbox is clear'}
          action={
            <div className="triage-actions">
              {total > 0 && <Button onClick={() => void undo()}>Undo last (Z)</Button>}
              <Button variant="primary" onClick={() => runCommand('add-paper')}>
                Add papers
              </Button>
              <Button onClick={() => navigate('graph')}>Back to graph</Button>
            </div>
          }
        >
          {total
            ? `You triaged ${total} paper${total === 1 ? '' : 's'}. Included papers are ready to read.`
            : 'Papers you add land here first, so you can include, exclude or park them in seconds.'}
        </EmptyState>
      </section>
    )

  return (
    <section className="triage">
      <header className="triage-top">
        <span>
          {done} of {total} triaged
        </span>
        <progress value={done} max={total} aria-label="Triage progress" />
        <button
          className="triage-link"
          aria-expanded={criteria}
          onClick={() => setCriteria(!criteria)}
        >
          Criteria
        </button>
      </header>
      {criteria && (
        <pre className="triage-criteria">
          {project?.criteriaMd ?? 'No criteria yet. Add them under Setup, in your project.'}
        </pre>
      )}
      <PaperCard card={current} rqs={rqs} onToggle={(rq) => toggle(rqs.indexOf(rq))} />
      {excluding ? (
        <div className="triage-actions" role="group" aria-label="Reason for excluding">
          {EXCLUDE_REASONS.map((r, i) => (
            <Button key={r} onClick={() => choose('exclude', r)}>
              <kbd>{i + 1}</kbd> {r}
            </Button>
          ))}
          <Button onClick={() => setExcluding(false)}>Cancel (Esc)</Button>
        </div>
      ) : (
        <div className="triage-actions">
          <Button variant="primary" onClick={() => choose('include')}>
            <kbd>I</kbd> Include
          </Button>
          <Button onClick={() => choose('maybe')}>
            <kbd>M</kbd> Maybe
          </Button>
          <Button onClick={() => setExcluding(true)}>
            <kbd>X</kbd> Exclude
          </Button>
          <Button onClick={defer}>
            <kbd>→</kbd> Next
          </Button>
          <Button onClick={() => void undo()}>
            <kbd>Z</kbd> Undo
          </Button>
        </div>
      )}
    </section>
  )
}
