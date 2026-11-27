import type { PaperProjectData } from '@strata/core'
import { mutate } from '../../lib/mutate'
import { undo } from '../../lib/history'
import { toast } from '../../toasts/toasts'
import type { Change } from './model'

/**
 * Saves a manifest change (plus value migrations and removed links) as one undoable step. `notice`
 * adds a toast with an Undo button, used for removals and merges.
 */
export async function apply(change: Change, notice?: string): Promise<void> {
  try {
    await mutate('Edit project setup', () =>
      window.strata.papers.saveSetup(change.manifest, change.migrations, change.removed),
    )
    if (notice) toast(notice, { label: 'Undo', run: () => void undo() })
  } catch (err) {
    toast(`Could not save: ${err instanceof Error ? err.message : String(err)}`)
  }
}

/** Asks before a change that clears paper data, saying how many papers `test` matches in the project. */
export async function confirmClear(
  projectId: string,
  what: string,
  test: (data: PaperProjectData) => boolean,
): Promise<boolean> {
  const list = await window.strata.papers.list(projectId)
  const papers = await Promise.all(list.map((p) => window.strata.papers.get(p.id)))
  const count = papers.filter((p) => p?.projects[projectId] && test(p.projects[projectId]!)).length
  return (
    count === 0 ||
    window.confirm(
      `${count} paper${count === 1 ? ' uses' : 's use'} ${what}. Continuing clears that data from ${count === 1 ? 'it' : 'them'}. You can undo right after.`,
    )
  )
}
