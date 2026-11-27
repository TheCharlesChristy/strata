import type {
  Dimension,
  DimensionOption,
  EvidenceType,
  Highlight,
  ResearchQuestion,
} from '@strata/core'
import { history, undo } from '../../../lib/history'
import { toast } from '../../../toasts/toasts'
import { MEANING } from '../meaning'
import type { PdfSelection } from './readSelection'

/** Everything an action needs to know about where the selection is. */
export interface Target {
  paperId: string
  projectId: string
  selection: PdfSelection
}

/**
 * Runs `steps` vault mutations as one undoable action: one Mod+Z steps main's history back `count`
 * times (main records each mutation separately).
 */
async function compound(label: string, count: number, run: () => Promise<void>): Promise<void> {
  let first = true
  const step = async (kind: 'undo' | 'redo') => {
    for (let i = 0; i < count; i++) await window.strata.history[kind]()
  }
  await history.execute({
    label,
    do: async () => {
      if (!first) return step('redo')
      first = false
      await run()
    },
    undo: () => step('undo'),
  })
  toast(label, { label: 'Undo', run: () => void undo() })
}

const addHighlight = (t: Target, meaning: Highlight['meaning'], note?: string) =>
  window.strata.highlights.add({
    paperId: t.paperId,
    page: t.selection.page,
    rects: t.selection.rects,
    colour: MEANING[meaning].colour,
    meaning,
    text: t.selection.text,
    note,
  })

const evidenceOf = (t: Target, highlightId: string) => ({
  quote: t.selection.text,
  page: t.selection.page,
  highlightId,
})

export const saveNote = (t: Target, note: string) =>
  compound('Note saved', 1, async () => void (await addHighlight(t, 'note', note || undefined)))

export const saveDimensionValue = (t: Target, dimension: Dimension, option: DimensionOption) =>
  compound(`Evidence for ${dimension.name}: ${option.label}`, 2, async () => {
    const id = await addHighlight(t, 'method')
    await window.strata.papers.setValue(t.paperId, t.projectId, dimension.id, {
      value: option.id,
      ...evidenceOf(t, id),
    })
  })

export const saveClaimEvidence = (t: Target, claimId: string, type: EvidenceType) =>
  compound(`Evidence ${type} claim`, 2, async () => {
    const id = await addHighlight(
      t,
      type === 'opposes' ? 'opposes' : type === 'supports' ? 'supports' : 'custom',
    )
    await window.strata.claims.linkEvidence(claimId, {
      paper: t.paperId,
      type,
      ...evidenceOf(t, id),
    })
  })

export const saveRqLink = (t: Target, rq: ResearchQuestion) =>
  compound(`Linked to ${rq.code}`, 2, async () => {
    await addHighlight(t, 'custom')
    await window.strata.papers.linkRq(t.paperId, t.projectId, rq.id, 'high')
  })

export const saveNewClaim = (t: Target, text: string) =>
  compound('Claim created', 3, async () => {
    const highlightId = await addHighlight(t, 'supports')
    const claimId = await window.strata.claims.addClaim(t.projectId, text, {
      createdFrom: 'highlight',
    })
    await window.strata.claims.linkEvidence(claimId, {
      paper: t.paperId,
      type: 'supports',
      ...evidenceOf(t, highlightId),
    })
  })
