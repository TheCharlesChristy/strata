import { undo } from '../../lib/history'
import { mutate } from '../../lib/mutate'
import { toast } from '../../toasts/toasts'

/** Runs an undoable vault edit and confirms it with an Undo toast. */
export async function edit(label: string, call: () => Promise<unknown>): Promise<void> {
  try {
    await mutate(label, call)
    toast(label, { label: 'Undo', run: () => void undo() })
  } catch (err) {
    toast(`Could not ${label.toLowerCase()}: ${err instanceof Error ? err.message : String(err)}`)
  }
}
