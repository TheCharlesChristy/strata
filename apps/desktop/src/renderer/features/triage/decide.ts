import type { TriageDecision } from '@strata/core'
import { history } from '../../lib/history'
import { mutate } from '../../lib/mutate'

/**
 * Records a triage decision as ONE undo step. Excluding also sets the paper's reading status
 * (with the reason), which takes two vault commands, so the step undoes and redoes both.
 */
export function decide(
  paperId: string,
  projectId: string,
  decision: TriageDecision['decision'],
  reason?: string,
): Promise<void> {
  const { papers, history: vaultHistory } = window.strata
  const calls = [() => papers.setTriage(paperId, projectId, decision, reason)]
  if (decision === 'exclude')
    calls.push(() => papers.setStatus(paperId, projectId, 'excluded', reason))
  let first = true
  return history.execute({
    label: `Triage: ${decision}`,
    do: async () => {
      if (first) {
        first = false
        for (const call of calls) await call()
      } else for (let i = 0; i < calls.length; i++) await vaultHistory.redo()
    },
    undo: async () => {
      for (let i = 0; i < calls.length; i++) await vaultHistory.undo()
    },
  })
}

/** Links the paper to an RQ, or removes the link. */
export const toggleLink = (paperId: string, projectId: string, rq: string, linked: boolean) =>
  mutate(linked ? 'Unlink research question' : 'Link research question', () =>
    linked
      ? window.strata.papers.unlinkRq(paperId, projectId, rq)
      : window.strata.papers.linkRq(paperId, projectId, rq, 'medium'),
  )
