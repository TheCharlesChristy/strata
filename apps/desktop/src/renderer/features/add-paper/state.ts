import type { ImportFile } from '@shared/api/importFiles'
import { createStore } from '../../lib/store'

interface DialogState {
  open: boolean
  /** Files handed in by a drop; they are imported straight away. */
  dropped: File[]
}

export const dialog = createStore<DialogState>({ open: false, dropped: [] })

export const openAddPaper = (dropped: File[] = []): void => dialog.set({ open: true, dropped })
export const closeAddPaper = (): void => dialog.set((d) => ({ ...d, open: false, dropped: [] }))

export const ACCEPTED = /\.(pdf|bib|bibtex|ris|json)$/i

export const readFiles = (files: File[]): Promise<ImportFile[]> =>
  Promise.all(
    files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })),
  )
