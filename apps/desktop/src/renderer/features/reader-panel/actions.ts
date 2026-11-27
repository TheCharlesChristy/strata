import type { Paper, PaperStatus } from '@strata/core'
import { mutate } from '../../lib/mutate'
import type { Coding } from './coding'

export const STATUSES: { status: Exclude<PaperStatus, 'excluded'>; label: string }[] = [
  { status: 'to-read', label: 'To read' },
  { status: 'reading', label: 'Reading' },
  { status: 'read', label: 'Read' },
]

export const setStatus = (paperId: string, projectId: string, status: PaperStatus) =>
  mutate(`Mark as ${status}`, () => window.strata.papers.setStatus(paperId, projectId, status))

/** Connects the paper to a choice, or disconnects it when it is already connected (single choice: replaces). */
export function toggleChoice(
  paper: Paper,
  projectId: string,
  coding: Coding,
  key: string,
  on: boolean,
) {
  const { papers } = window.strata
  if (coding.id === 'rq')
    return mutate(on ? 'Unlink research question' : 'Link research question', () =>
      on
        ? papers.unlinkRq(paper.id, projectId, key)
        : papers.linkRq(paper.id, projectId, key, 'medium'),
    )
  return mutate(on ? 'Clear value' : 'Set value', () =>
    on
      ? papers.clearValue(paper.id, projectId, coding.id, coding.multi ? key : undefined)
      : papers.setValue(paper.id, projectId, coding.id, { value: key }),
  )
}
