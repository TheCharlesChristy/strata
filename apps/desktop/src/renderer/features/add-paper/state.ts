import type { ImportFile } from '@shared/api/importFiles'
import { createStore } from '../../lib/store'

export type Tab = 'doi' | 'file' | 'manual'

interface DialogState {
  open: boolean
  tab: Tab
  /** Files handed in by a drop; the dialog proposes them straight away. */
  dropped: File[]
}

export const dialog = createStore<DialogState>({ open: false, tab: 'doi', dropped: [] })

export const openAddPaper = (tab: Tab = 'doi', dropped: File[] = []): void =>
  dialog.set({ open: true, tab, dropped })
export const closeAddPaper = (): void => dialog.set((d) => ({ ...d, open: false, dropped: [] }))

export const ACCEPTED = /\.(pdf|bib|bibtex|ris|json)$/i

export const readFiles = (files: File[]): Promise<ImportFile[]> =>
  Promise.all(
    files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })),
  )
