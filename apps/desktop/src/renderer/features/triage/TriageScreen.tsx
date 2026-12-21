import { useEffect } from 'react'
import { Button, EmptyState, Icon } from '@strata/ui'
import { runCommand } from '../../commands/registry'
import { undo } from '../../lib/history'
import { toast } from '../../toasts/toasts'
import { goBack, navigate } from '../../shell/router'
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

  const rqs = (manifest?.researchQuestions ?? [])
    .filter((q) => q.projectId === projectId)
    .sort((a, b) => a.order - b.order)

  const run = (work: Promise<void>) => work.catch((e: unknown) => toast(String(e)))

  const choose = (decision: 'include' | 'exclude') => {
    if (!current || !projectId) return
    void run(decide(current.id, projectId, decision).then(() => patch(current.id, { decision })))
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
      if (key === 'z') void undo()
      else if (!current) return
      else if (key === 'i') choose('include')
      else if (key === 'x') choose('exclude')
      else if (key === 'arrowright') defer()
      else if (digit >= 0) toggle(digit)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!projectId) return null

  if (!current)
    return (
      <section className="route">
        <EmptyState
          title={total ? 'All caught up' : 'Nothing to review'}
          action={
            <div className="triage-actions">
              {total > 0 && (
                <Button variant="quiet" onClick={() => void undo()}>
                  Undo last
                </Button>
              )}
              <Button onClick={() => runCommand('add-paper')}>Add papers</Button>
              <Button variant="primary" onClick={() => navigate('papers')}>
                See all papers
              </Button>
            </div>
          }
        >
          {total
            ? `You reviewed ${total} paper${total === 1 ? '' : 's'}. Included papers are ready to read.`
            : 'New papers wait here so you can include or exclude them in seconds.'}
        </EmptyState>
      </section>
    )

  return (
    <section className="triage">
      <header className="triage-top">
        <Button variant="quiet" onClick={() => goBack('papers')}>
          <Icon name="back" size={14} /> Back to papers
        </Button>
        <span className="grow" />
        <span className="triage-count">
          {done} of {total} reviewed
        </span>
        <progress value={done} max={total} aria-label="Review progress" />
      </header>
      <p className="triage-how">
        Read the summary. Tick the questions it helps answer. Then <strong>Include</strong> it to
        read later, or <strong>Exclude</strong> it.
      </p>
      <PaperCard card={current} rqs={rqs} onToggle={(rq) => toggle(rqs.indexOf(rq))} />
      <div className="triage-actions triage-bar" role="group" aria-label="Decision">
        <Button variant="primary" onClick={() => choose('include')}>
          Include <kbd>I</kbd>
        </Button>
        <Button onClick={() => choose('exclude')}>
          Exclude <kbd>X</kbd>
        </Button>
        <Button variant="quiet" onClick={defer}>
          Skip <kbd>→</kbd>
        </Button>
        <Button variant="quiet" onClick={() => void undo()}>
          Undo <kbd>Z</kbd>
        </Button>
      </div>
    </section>
  )
}
