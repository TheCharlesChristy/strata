import { applyChanges, diff } from '../../commands/patch'
import type { History } from '../../history'
import { makeCitekey } from '../../model/citekey'
import type { Paper, PaperProjectData } from '../../model/types'
import type { Vault } from '../../vault/vault'
import { mergeMeta } from './dedupe'
import { suggestRqs } from './suggest'
import type { ImportDecision, ImportRef, ImportResult, RqSuggestion } from './types'

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

/** Tags go to a matching option of a multi-choice dimension; the rest are kept in the notes. */
function applyTags(
  vault: Vault,
  projectId: string,
  paper: Paper,
  data: PaperProjectData,
  tags: string[],
) {
  const dims = vault.manifest.dimensions.filter(
    (d) => d.projectId === projectId && d.type === 'multi',
  )
  const left: string[] = []
  for (const tag of tags) {
    const t = tag.toLowerCase()
    const hit = dims
      .flatMap((d) => d.options.map((o) => ({ d, o })))
      .find(({ o }) => [o.id, o.label].some((x) => x.toLowerCase() === t))
    if (!hit) left.push(tag)
    else if (!(data.values[hit.d.id] ?? []).some((v) => v.value === hit.o.id))
      data.values[hit.d.id] = [...(data.values[hit.d.id] ?? []), { value: hit.o.id }]
  }
  const line = left.length ? `Imported tags: ${left.join(', ')}` : ''
  if (line && !paper.notes.includes(line))
    paper.notes = paper.notes ? `${paper.notes}\n\n${line}` : line
}

/** A side effect that belongs to the same undo step as the import, e.g. storing dropped PDFs. */
export interface ImportExtra {
  do(ids: string[]): Promise<void>
  undo(ids: string[]): Promise<void>
}

/**
 * Applies the confirmed decisions to the vault as ONE undoable step: new papers go to the
 * project's inbox (status to-read), merges keep the existing paper's id, notes and codings.
 * Returns RQ link suggestions with reasons; nothing is linked until the user confirms.
 */
export async function applyImport(
  vault: Vault,
  history: History,
  projectId: string,
  decisions: readonly ImportDecision[],
  now: () => string = () => new Date().toISOString(),
  extra?: ImportExtra,
): Promise<ImportResult> {
  const rqs = vault.manifest.researchQuestions.filter((r) => r.projectId === projectId)
  const taken = new Set(await vault.ids('paper'))
  const steps: { before: Paper | null; after: Paper }[] = []
  const suggestions: RqSuggestion[] = []
  const ids: string[] = []
  const staged = new Map<string, Paper>()

  const touch = (paper: Paper, ref: ImportRef) => {
    const data = (paper.projects[projectId] ??= { status: 'to-read', rqs: [], values: {} })
    applyTags(vault, projectId, paper, data, ref.tags)
  }

  for (const { ref, mergeInto } of decisions) {
    const before = mergeInto
      ? (staged.get(mergeInto) ?? (await vault.read('paper', mergeInto)))
      : null
    let after: Paper
    if (before) {
      after = clone(mergeMeta(before, ref.meta))
      touch(after, ref)
    } else {
      const id = makeCitekey(ref.meta, taken)
      taken.add(id)
      after = { ...ref.meta, id, addedAt: now(), projects: {}, notes: '' }
      touch(after, ref)
      for (const s of suggestRqs(ref, rqs)) suggestions.push({ paperId: id, ...s })
    }
    // A paper touched twice in one batch keeps its first "before" so undo restores the original.
    const first = steps.find((s) => s.after.id === after.id)
    if (first) first.after = after
    else steps.push({ before: before ? clone(before) : null, after })
    staged.set(after.id, after)
    ids.push(after.id)
  }

  // Merged papers get field-level edits applied to a fresh read, so later saves survive undo and redo.
  const run = (side: 'old' | 'new') => async () => {
    for (const s of steps) {
      if (!s.before) {
        await (side === 'new' ? vault.write('paper', s.after) : vault.remove('paper', s.after.id))
        continue
      }
      const changes = diff(s.before, s.after)
      await vault.update('paper', s.after.id, (p) => applyChanges(p, changes, side))
    }
  }
  await history.execute({
    label: `Import ${steps.length} paper${steps.length === 1 ? '' : 's'}`,
    do: async () => {
      await run('new')()
      await extra?.do(ids)
    },
    undo: async () => {
      await extra?.undo(ids)
      await run('old')()
    },
  })
  const added = steps.filter((s) => !s.before).length
  return { ids, added, merged: decisions.length - added, suggestions }
}
