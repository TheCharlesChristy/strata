import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  API_METHODS,
  CHANGE_CHANNEL,
  channel,
  type StrataApi,
  type StrataEvents,
} from '../shared/api'

/** Electron prefixes errors from main with "Error invoking remote method '…': Error: "; users see only the message. */
const clean = (err: unknown): never => {
  const message = err instanceof Error ? err.message : String(err)
  throw new Error(message.replace(/^Error invoking remote method '[^']+': (?:\w*Error: )?/, ''))
}

const api = Object.fromEntries(
  Object.entries(API_METHODS).map(([ns, methods]) => [
    ns,
    Object.fromEntries(
      Object.keys(methods).map((m) => [
        m,
        (...args: unknown[]) => ipcRenderer.invoke(channel(ns, m), ...args).catch(clean),
      ]),
    ),
  ]),
) as unknown as StrataApi

const events: StrataEvents = {
  onChange(listener) {
    const handler = (_e: IpcRendererEvent, change: Parameters<typeof listener>[0]) =>
      listener(change)
    ipcRenderer.on(CHANGE_CHANNEL, handler)
    return () => void ipcRenderer.off(CHANGE_CHANNEL, handler)
  },
}

contextBridge.exposeInMainWorld('strata', { ...api, ...events })
