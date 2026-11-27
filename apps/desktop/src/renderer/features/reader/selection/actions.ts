import type {
  Dimension,
  DimensionOption,
  EvidenceType,
  Highlight,
  ResearchQuestion,
} from '@strata/core'
import { undo } from '../../../lib/history'
import { mutate } from '../../../lib/mutate'
import { toast } from '../../../toasts/toasts'
import { MEANING } from '../meaning'
import type { PdfSelection } from './readSelection'

/** Everything an action needs to know about where the selection is. */
export interface Target {
  paperId: string
  projectId: string
  selection: PdfSelection
}

/** Runs vault mutations as one undoable action, confirmed with an Undo toast. */
async function compound(label: string, run: () => Promise<void>): Promise<void> {
  await mutate(label, run)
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
  compound('Note saved', async () => void (await addHighlight(t, 'note', note || undefined)))

export const saveDimensionValue = (t: Target, dimension: Dimension, option: DimensionOption) =>
  compound(`Evidence for ${dimension.name}: ${option.label}`, async () => {
    const id = await addHighlight(t, 'method')
    await window.strata.papers.setValue(t.paperId, t.projectId, dimension.id, {
      value: option.id,
      ...evidenceOf(t, id),
    })
  })

export const saveClaimEvidence = (t: Target, claimId: string, type: EvidenceType) =>
  compound(`Evidence ${type} claim`, async () => {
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
  compound(`Linked to ${rq.code}`, async () => {
    await addHighlight(t, 'custom')
    await window.strata.papers.linkRq(t.paperId, t.projectId, rq.id, 'high')
  })

export const saveNewClaim = (t: Target, text: string) =>
  compound('Claim created', async () => {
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
