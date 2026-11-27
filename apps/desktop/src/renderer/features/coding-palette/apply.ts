import { slugify, uniqueId, type EvidenceType } from '@strata/core'
import { history } from '../../lib/history'
import type { CodeAction } from './items'

/** Applies one action to a single paper through the vault commands (each is one entry in main's history). */
async function applyTo(
  action: CodeAction,
  paperId: string,
  projectId: string,
  evidence: EvidenceType,
  optionId: string,
): Promise<void> {
  const { papers, claims } = window.strata
  switch (action.kind) {
    case 'value':
    case 'newValue':
      return papers.setValue(paperId, projectId, action.dimension.id, { value: optionId })
    case 'rq':
      return papers.linkRq(paperId, projectId, action.rq.id, 'medium')
    case 'claim':
      return claims.linkEvidence(action.claim.id, { paper: paperId, type: evidence })
  }
}

/** Adds the option to the dimension in strata.json and returns its id. */
async function addOption(dimensionId: string, label: string): Promise<string> {
  const manifest = await window.strata.vault.manifest()
  const dimension = manifest.dimensions.find((d) => d.id === dimensionId)
  if (!dimension) throw new Error('That dimension no longer exists')
  const id = uniqueId(slugify(label) || 'value', new Set(dimension.options.map((o) => o.id)))
  dimension.options.push({ id, label })
  await window.strata.vault.saveManifest(manifest)
  return id
}

const repeat = async (n: number, step: () => Promise<unknown>) => {
  for (let i = 0; i < n; i++) await step()
}

/**
 * Codes every paper with the action as ONE undo step (undo/redo step main's history once per
 * paper). A new option stays in the codebook when undone; only the coding is reverted.
 * Returns the label shown in the confirmation toast.
 */
export async function applyCoding(
  action: CodeAction,
  paperIds: readonly string[],
  projectId: string,
  evidence: EvidenceType,
): Promise<string> {
  const label = `Coded ${paperIds.length} paper${paperIds.length === 1 ? '' : 's'}`
  let first = true
  let optionId = action.kind === 'value' ? action.option.id : ''
  await history.execute({
    label,
    do: async () => {
      if (!first) {
        await repeat(paperIds.length, window.strata.history.redo)
        return
      }
      first = false
      if (action.kind === 'newValue') optionId = await addOption(action.dimension.id, action.label)
      for (const id of paperIds) await applyTo(action, id, projectId, evidence, optionId)
    },
    undo: async () => {
      await repeat(paperIds.length, window.strata.history.undo)
    },
  })
  return label
}
