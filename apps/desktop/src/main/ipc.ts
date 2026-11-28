import { app, ipcMain } from 'electron'
import { channel, type Namespace, type StrataApi } from '../shared/api'
import { APP_ORIGIN } from './schemes'

/** What a main feature folder's index.ts exports as `handlers`: the namespaces it implements. */
export type Handlers = { [N in Namespace]?: StrataApi[N] }

/** Only the app's own page may call the API: app://strata, or the dev server when unpackaged. */
function fromApp(url: string): boolean {
  const dev = process.env['ELECTRON_RENDERER_URL']
  return dev && !app.isPackaged ? url.startsWith(dev) : url.startsWith(`${APP_ORIGIN}/`)
}

/** Registers every method of a feature's implementation as an IPC handler. */
export function expose<N extends Namespace>(ns: N, impl: StrataApi[N]): void {
  for (const [method, fn] of Object.entries(impl)) {
    ipcMain.handle(channel(ns, method), (event, ...args) => {
      if (!event.senderFrame || event.senderFrame.parent || !fromApp(event.senderFrame.url))
        throw new Error('Blocked IPC call from an untrusted frame')
      return (fn as (...a: unknown[]) => unknown)(...args)
    })
  }
}

/** Placeholder body for methods a later feature will implement. */
export const notImplemented = (what: string) => (): never => {
  throw new Error(`${what} is not implemented yet`)
}
