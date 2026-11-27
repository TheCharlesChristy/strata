/**
 * Runs vault mutations as ONE undo step: main records every command made during `call` in its
 * history and merges them under `label`, so Mod+Z / Mod+Shift+Z need no renderer-side stack.
 */
export async function mutate(label: string, call: () => Promise<unknown>): Promise<void> {
  const { history } = window.strata
  await history.begin()
  try {
    await call()
  } finally {
    await history.end(label)
  }
}
