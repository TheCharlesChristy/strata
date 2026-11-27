import { contextBridge, ipcRenderer } from 'electron'
import { API_METHODS, channel, type StrataApi } from '../shared/api'

const strata = Object.fromEntries(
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

contextBridge.exposeInMainWorld('strata', strata)
