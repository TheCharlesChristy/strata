import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  API_METHODS,
  CHANGE_CHANNEL,
  channel,
  type StrataApi,
  type StrataEvents,
} from '../shared/api'

const api = Object.fromEntries(
  Object.entries(API_METHODS).map(([ns, methods]) => [
    ns,
    Object.fromEntries(
      Object.keys(methods).map((m) => [
        m,
        (...args: unknown[]) => ipcRenderer.invoke(channel(ns, m), ...args),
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
