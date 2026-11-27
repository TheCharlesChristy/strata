import type { EvidenceType } from '@strata/core'
import { undo } from '../../../lib/history'
import { mutate } from '../../../lib/mutate'
import { toast } from '../../../toasts/toasts'
import type { Connection } from '../model/connect'

/** Applies a drag-to-connect as one undoable vault command and says so with an Undo toast. */
export async function applyConnection(
  c: Connection,
  projectId: string,
  names: { paper: string; target: string },
  evidence?: EvidenceType,
): Promise<void> {
  const { papers, claims } = window.strata
  try {
    if (c.kind === 'rq')
      await mutate('Link paper to research question', () =>
        papers.linkRq(c.paperId, projectId, c.rqId, 'medium'),
      )
    else if (c.kind === 'value')
      await mutate('Set dimension value', () =>
        papers.setValue(c.paperId, projectId, c.dimensionId, { value: c.optionId }),
      )
    else
      await mutate(`Paper ${evidence} claim`, () =>
        claims.linkEvidence(c.claimId, { paper: c.paperId, type: evidence ?? 'supports' }),
      )
    const verb = c.kind === 'claim' ? `${evidence} ` : 'linked to '
    toast(`${names.paper} ${verb}${names.target}`, { label: 'Undo', run: () => void undo() })
  } catch (err) {
    toast(`Could not connect: ${err instanceof Error ? err.message : String(err)}`)
  }
}
