import type { Paper } from '@strata/core'
import { mutate } from '../../lib/mutate'
import type { Coding } from './coding'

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
