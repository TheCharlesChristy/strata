import { createStore, useStore } from '../lib/store'

export interface Selection {
  projectId: string | null
  /** Selected graph node ids (`<kind>:<entity id>`); the first one drives the side panel. */
  nodeIds: readonly string[]
  /** Paper open in the reader, if any. Navigate with `navigate('reader')` from shell/router. */
  paperId: string | null
}

const selection = createStore<Selection>({ projectId: null, nodeIds: [], paperId: null })

export const useSelection = (): Selection => useStore(selection)
export const getSelection = (): Selection => selection.get()

export const setProject = (projectId: string | null): void =>
  selection.set((s) => (s.projectId === projectId ? s : { projectId, nodeIds: [], paperId: null }))
export const selectNodes = (nodeIds: readonly string[]): void =>
  selection.set((s) => ({ ...s, nodeIds }))
export const openPaper = (paperId: string | null): void => selection.set((s) => ({ ...s, paperId }))

/** Set to ask the Project screen to open its "new project" form; the screen clears it once shown. */
export const newProjectRequest = createStore(false)
