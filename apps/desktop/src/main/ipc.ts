import { ipcMain } from 'electron'
import { channel, type Namespace, type StrataApi } from '../shared/api'

/** Registers every method of a feature's implementation as an IPC handler. */
export function expose<N extends Namespace>(ns: N, impl: StrataApi[N]): void {
  for (const [method, fn] of Object.entries(impl)) {
    ipcMain.handle(channel(ns, method), (_event, ...args) =>
      (fn as (...a: unknown[]) => unknown)(...args),
    )
  }
}

/** Placeholder body for methods a later feature will implement. */
export const notImplemented = (what: string) => (): never => {
  throw new Error(`${what} is not implemented yet`)
}
