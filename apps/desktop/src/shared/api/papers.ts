import type { Paper, PaperStatus } from '@strata/core'
import { flag, type CommandsOf, type Methods } from './util'

export interface PaperSummary {
  id: string
  title: string
  year: number | null
  status: PaperStatus
}

/** Undoable vault mutations, forwarded to the open vault's commands (main keeps one history). */
export const PAPER_COMMANDS = [
  'addPaper',
  'setStatus',
  'linkRq',
  'unlinkRq',
  'setValue',
  'clearValue',
  'setTriage',
  'archivePaper',
  'setNotes',
  'saveSetup',
] as const

export type PapersApi = CommandsOf<typeof PAPER_COMMANDS> & {
  /** Papers of a project that are not archived. */
  list(projectId: string): Promise<PaperSummary[]>
  get(id: string): Promise<Paper | null>
}

export const papersMethods: Methods<PapersApi> = { ...flag(PAPER_COMMANDS), list: true, get: true }
