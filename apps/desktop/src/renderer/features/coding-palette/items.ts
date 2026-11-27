import type {
  Claim,
  Dimension,
  DimensionOption,
  ResearchQuestion,
  VaultManifest,
} from '@strata/core'
import { fuzzyFilter } from '../../lib/fuzzy'

/** What choosing an item does to the selected papers. */
export type CodeAction =
  | { kind: 'value'; dimension: Dimension; option: DimensionOption }
  | { kind: 'newValue'; dimension: Dimension; label: string }
  | { kind: 'rq'; rq: ResearchQuestion }
  | { kind: 'claim'; claim: Claim }

export interface CodeItem {
  id: string
  label: string
  detail: string
  action: CodeAction
}

const isChoice = (d: Dimension) => d.type === 'single' || d.type === 'multi'

/** Everything a paper can be coded with in a project, fuzzy-filtered by `query`, plus "+ new value" entries. */
export function codingItems(
  manifest: VaultManifest,
  claims: readonly Claim[],
  projectId: string,
  query: string,
): CodeItem[] {
  const dimensions = manifest.dimensions
    .filter((d) => d.projectId === projectId && isChoice(d))
    .sort((a, b) => a.order - b.order)
  const all: CodeItem[] = [
    ...dimensions.flatMap((dimension) =>
      dimension.options.map((option) => ({
        id: `value:${dimension.id}:${option.id}`,
        label: `${dimension.name}: ${option.label}`,
        detail: 'Set dimension value',
        action: { kind: 'value', dimension, option } as const,
      })),
    ),
    ...manifest.researchQuestions
      .filter((rq) => rq.projectId === projectId)
      .sort((a, b) => a.order - b.order)
      .map((rq) => ({
        id: `rq:${rq.id}`,
        label: `${rq.code} ${rq.text}`,
        detail: 'Link to research question',
        action: { kind: 'rq', rq } as const,
      })),
    ...claims
      .filter((c) => c.projectId === projectId && !c.archived)
      .map((claim) => ({
        id: `claim:${claim.id}`,
        label: claim.text,
        detail: 'Supports claim (Shift+Enter: opposes)',
        action: { kind: 'claim', claim } as const,
      })),
  ]
  const text = query.trim()
  const found = fuzzyFilter(all, text, (i) => i.label)
  if (!text) return found
  const fresh = dimensions
    .filter((d) => !d.options.some((o) => o.label.toLowerCase() === text.toLowerCase()))
    .map((dimension) => ({
      id: `new:${dimension.id}`,
      label: `+ New value "${text}" in ${dimension.name}`,
      detail: 'Adds the option to the dimension and applies it',
      action: { kind: 'newValue', dimension, label: text } as const,
    }))
  return [...found, ...fresh]
}
