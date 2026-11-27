import type { PaperStatus } from '@strata/core'
import { register } from '../commands/registry'
import { registerSlot } from '../registries/slots'
import { edit } from './edit'
import { askExcludeReason, ExcludeReason } from './ExcludeReason'
import { getSelection } from '../stores/selection'

export const STATUSES: readonly { id: Exclude<PaperStatus, 'excluded'>; label: string }[] = [
  { id: 'to-read', label: 'To read' },
  { id: 'reading', label: 'Reading' },
  { id: 'read', label: 'Read' },
]

registerSlot('app.overlay', 'exclude-reason', ExcludeReason)

/** Excluding always asks for a reason (L-5); cancelling the question changes nothing. */
export async function setPaperStatus(paperId: string, projectId: string, status: PaperStatus) {
  const reason = status === 'excluded' ? await askExcludeReason() : undefined
  if (reason === null) return
  await edit(`Mark as ${status}`, () =>
    window.strata.papers.setStatus(paperId, projectId, status, reason),
  )
}

/** The selected paper node, else the paper open in the reader. */
function currentPaper(): string | undefined {
  const { nodeIds, paperId } = getSelection()
  const node = nodeIds[0]
  return node?.startsWith('paper:') ? node.slice('paper:'.length) : (paperId ?? undefined)
}

// Keyboard path for the status control, in the graph and in the reader.
for (const s of [...STATUSES, { id: 'excluded' as const, label: 'Excluded' }])
  register({
    id: `paper.mark-${s.id}`,
    title: `Mark paper as ${s.label}`,
    run() {
      const { projectId } = getSelection()
      const id = currentPaper()
      if (projectId && id) void setPaperStatus(id, projectId, s.id)
    },
  })
