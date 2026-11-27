import { toast } from '../toasts/toasts'

/** Undo and redo step the open vault's history in main, the only undo stack. */
async function step(kind: 'undo' | 'redo') {
  try {
    const label = await window.strata.history[kind]()
    toast(label ? `${kind === 'undo' ? 'Undid' : 'Redid'}: ${label}` : `Nothing to ${kind}`)
  } catch (err) {
    toast(`Could not ${kind}: ${err instanceof Error ? err.message : String(err)}`)
  }
}

export const undo = () => step('undo')
export const redo = () => step('redo')
