import { history } from './history'

/**
 * Runs a vault mutation (an api call that main records in its own history) and registers it with
 * the app-wide undo stack, so Mod+Z / Mod+Shift+Z step main's history in lock step.
 */
export function mutate(label: string, call: () => Promise<unknown>): Promise<void> {
  let first = true
  return history.execute({
    label,
    do: async () => {
      if (first) {
        first = false
        await call()
      } else await window.strata.history.redo()
    },
    undo: async () => void (await window.strata.history.undo()),
  })
}
