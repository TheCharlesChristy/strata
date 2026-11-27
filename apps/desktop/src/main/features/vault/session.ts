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
  close(): void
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
  current?.close()
  current = null
  let timer: NodeJS.Timeout | undefined
  const fs = nodeFs(path)
  const vault = await Vault.open(fs, {
    scheduleFlush: () => void (timer = setTimeout(() => void vault.flush(), FLUSH_DELAY_MS)),
  })
  const index = await Index.open(sqliteSource(path))
  await index.rebuild(vault)
  const detach = index.attach(vault)
  vault.onChange((change) =>
    BrowserWindow.getAllWindows().forEach((w) => w.webContents.send(CHANGE_CHANNEL, change)),
  )
  const history = new History()
  current = {
    info: { path, name },
    vault,
    index,
    history,
    commands: createCommands(vault, history),
    close() {
      clearTimeout(timer)
      detach()
      vault.close()
      void index.idle().then(() => index.close())
    },
  }
  openListeners.forEach((l) => l(current!))
  return current
}
