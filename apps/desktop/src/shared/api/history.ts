import type { Methods } from './util'

/** Undo/redo of vault mutations; each returns the label of the step, or null when empty. */
export interface HistoryApi {
  undo(): Promise<string | null>
  redo(): Promise<string | null>
}

export const historyMethods: Methods<HistoryApi> = { undo: true, redo: true }
