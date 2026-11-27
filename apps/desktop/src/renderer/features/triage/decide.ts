import type { TriageDecision } from '@strata/core'
import { mutate } from '../../lib/mutate'

/** Records a triage decision as ONE undo step. Excluding also sets the paper's reading status. */
export function decide(
  paperId: string,
  projectId: string,
  decision: TriageDecision['decision'],
  reason?: string,
): Promise<void> {
  const { papers } = window.strata
  return mutate(`Triage: ${decision}`, async () => {
    await papers.setTriage(paperId, projectId, decision, reason)
    if (decision === 'exclude') await papers.setStatus(paperId, projectId, 'excluded', reason)
  })
}

/** Links the paper to an RQ, or removes the link. */
export const toggleLink = (paperId: string, projectId: string, rq: string, linked: boolean) =>
  mutate(linked ? 'Unlink research question' : 'Link research question', () =>
    linked
      ? window.strata.papers.unlinkRq(paperId, projectId, rq)
      : window.strata.papers.linkRq(paperId, projectId, rq, 'medium'),
  )
