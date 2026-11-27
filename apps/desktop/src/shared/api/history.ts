import type { Methods } from './util'

/** Undo/redo of vault mutations; each returns the label of the step, or null when empty. */
export interface HistoryApi {
  undo(): Promise<string | null>
  redo(): Promise<string | null>
  /** Mutations made until `end` are recorded as one undo step named `label`. */
  begin(): Promise<void>
  end(label: string): Promise<void>
}

export const historyMethods: Methods<HistoryApi> = {
  undo: true,
  redo: true,
  begin: true,
  end: true,
}
