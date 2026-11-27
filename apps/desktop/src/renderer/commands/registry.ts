import { useEffect } from 'react'
import { createStore, useStore } from '../lib/store'

export interface Command {
  id: string
  title: string
  /** e.g. "Mod+K" or "Mod+Shift+Z"; Mod is Ctrl (Cmd on macOS). */
  shortcut?: string
  run(): void
}

const commands = createStore<readonly Command[]>([])

/** Adds a command and returns a function that removes it. Re-registering an id replaces it. */
export function register(cmd: Command): () => void {
  commands.set((list) => [...list.filter((c) => c.id !== cmd.id), cmd])
  return () => commands.set((list) => list.filter((c) => c !== cmd))
}

export const useCommandList = (): readonly Command[] => useStore(commands)

export const getCommands = (): readonly Command[] => commands.get()

export const runCommand = (id: string): void =>
  getCommands()
    .find((c) => c.id === id)
    ?.run()

/** Registers commands for the lifetime of the calling component. */
export function useCommands(list: readonly Command[]): void {
  useEffect(() => {
    const offs = list.map(register)
    return () => offs.forEach((off) => off())
    // eslint-disable-next-line react-hooks/exhaustive-deps -- callers pass a fresh array each render
  }, [list.map((c) => c.id + c.shortcut).join()])
}
