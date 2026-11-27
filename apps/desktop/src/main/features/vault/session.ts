import { BrowserWindow } from 'electron'
import { createCommands, History, Index, Vault, type Commands } from '@strata/core'
import { CHANGE_CHANNEL, type VaultInfo } from '../../../shared/api'
import { nodeFs } from './nodeFs'
import { sqliteSource } from './sqliteSource'

/** Watcher events of a burst are processed together after this quiet period. */
const FLUSH_DELAY_MS = 150

export interface Session {
  info: VaultInfo
  vault: Vault
  index: Index
  history: History
  commands: Commands
  /** Stops watching and closes the index once it has applied every pending change. */
  close(): Promise<void>
}

let current: Session | null = null
const openListeners = new Set<(s: Session) => void>()

/** Runs `listener` every time a vault session opens (features attach their own watchers to it). */
export const onSessionOpen = (listener: (s: Session) => void): void =>
  void openListeners.add(listener)

/** The vault the window currently has open; other features read it from here. */
export const openVault = (): VaultInfo | null => current?.info ?? null

/** The open session; features call this per request so they never hold a closed vault. */
export function session(): Session {
  if (!current) throw new Error('No vault is open')
  return current
}

/** Opens a vault folder (closing the previous one), rebuilds its index and forwards changes to windows. */
export async function openSession(path: string, name: string): Promise<Session> {
  const previous = current
  current = null
  await previous?.close() // the old index must be shut before a new one opens the same file
  let timer: NodeJS.Timeout | undefined
  const fs = nodeFs(path)
  const vault = await Vault.open(fs, {
    scheduleFlush: () => void (timer = setTimeout(() => void vault.flush(), FLUSH_DELAY_MS)),
  })
  let index: Index | undefined
  try {
    index = await Index.open(sqliteSource(path))
    await index.rebuild(vault)
  } catch (err) {
    vault.close()
    index?.close()
    throw err
  }
  const open = index
  const detach = open.attach(vault)
  vault.onChange((change) =>
    BrowserWindow.getAllWindows().forEach((w) => w.webContents.send(CHANGE_CHANNEL, change)),
  )
  const history = new History()
  current = {
    info: { path, name },
    vault,
    index: open,
    history,
    commands: createCommands(vault, history),
    async close() {
      clearTimeout(timer)
      detach()
      vault.close()
      await open.idle()
      open.close()
    },
  }
  openListeners.forEach((l) => l(current!))
  return current
}
