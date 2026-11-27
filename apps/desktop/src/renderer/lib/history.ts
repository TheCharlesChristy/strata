import { History } from '@strata/core'
import { toast } from '../toasts/toasts'

/** App-wide undo history. Features push reversible actions with history.execute. */
export const history = new History()

async function step(kind: 'undo' | 'redo') {
  try {
    const label = await history[kind]()
    toast(label ? `${kind === 'undo' ? 'Undid' : 'Redid'}: ${label}` : `Nothing to ${kind}`)
  } catch (err) {
    toast(`Could not ${kind}: ${err instanceof Error ? err.message : String(err)}`)
  }
}

export const undo = () => step('undo')
export const redo = () => step('redo')
