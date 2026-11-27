import { mutate } from '../../lib/mutate'
import { undo } from '../../lib/history'
import { toast } from '../../toasts/toasts'
import type { Change } from './model'

/**
 * Saves a manifest change (plus value migrations) as one undoable step. `notice` adds a toast with
 * an Undo button, used for removals and merges.
 */
export async function apply(change: Change, notice?: string): Promise<void> {
  const migrations = (change.migrations ?? []).map((m) => ({
    ...m,
    projectId: change.manifest.dimensions.find((d) => d.id === m.dimensionId)!.projectId,
  }))
  try {
    await mutate('Edit project setup', () =>
      window.strata.papers.saveSetup(change.manifest, migrations),
    )
    if (notice) toast(notice, { label: 'Undo', run: () => void undo() })
  } catch (err) {
    toast(`Could not save: ${err instanceof Error ? err.message : String(err)}`)
  }
}
