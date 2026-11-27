import type { History } from '../history'
import type { Vault } from '../vault/vault'
import { claimCommands } from './claims'
import { conceptCommands } from './concepts'
import { createContext } from './context'
import { paperCommands } from './papers'
import { setupCommands } from './setup'

export type Commands = ReturnType<typeof createCommands>

/** Every mutation of the vault as an undoable command. Edits write files; the index follows via vault changes. */
export function createCommands(
  vault: Vault,
  history: History,
  now: () => string = () => new Date().toISOString(),
) {
  const ctx = createContext(vault, history, now)
  return {
    ...paperCommands(ctx),
    ...claimCommands(ctx),
    ...conceptCommands(ctx),
    ...setupCommands(ctx),
  }
}
