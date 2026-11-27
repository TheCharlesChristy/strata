import { makeCitekey } from '../model/citekey'
import type {
  DimensionValue,
  Paper,
  PaperProjectData,
  PaperStatus,
  Relevance,
  TriageDecision,
} from '../model/types'
import type { CommandContext } from './context'

/** The paper's data for a project, created (status to-read) the first time the paper is touched in it. */
function projectData(paper: Paper, projectId: string): PaperProjectData {
  return (paper.projects[projectId] ??= { status: 'to-read', rqs: [], values: {} })
}

export function paperCommands(ctx: CommandContext) {
  const editProject = (
    paperId: string,
    projectId: string,
    label: string,
    change: (data: PaperProjectData) => void,
  ) => ctx.edit('paper', paperId, label, (p) => change(projectData(p, projectId)))

  return {
    /** Creates a paper with a fresh citekey (never changed afterwards); returns the citekey. */
    async addPaper(
      meta: Omit<Paper, 'id' | 'addedAt' | 'projects' | 'notes'>,
      projectId?: string,
    ): Promise<string> {
      const id = makeCitekey(meta, new Set(await ctx.vault.ids('paper')))
      const paper: Paper = { ...meta, id, addedAt: ctx.now(), projects: {}, notes: '' }
      if (projectId) projectData(paper, projectId)
      await ctx.create('paper', paper, 'Add paper')
      return id
    },

    setStatus: (paperId: string, projectId: string, status: PaperStatus, excludedReason?: string) =>
      editProject(paperId, projectId, `Mark as ${status}`, (d) => {
        d.status = status
        d.excludedReason = status === 'excluded' ? excludedReason : undefined
      }),

    /** Links a paper to an RQ, or changes the relevance of an existing link. */
    linkRq: (paperId: string, projectId: string, rq: string, relevance: Relevance) =>
      editProject(paperId, projectId, 'Link paper to research question', (d) => {
        const existing = d.rqs.find((l) => l.rq === rq)
        if (existing) existing.relevance = relevance
        else d.rqs.push({ rq, relevance })
      }),

    unlinkRq: (paperId: string, projectId: string, rq: string) =>
      editProject(paperId, projectId, 'Unlink paper from research question', (d) => {
        d.rqs = d.rqs.filter((l) => l.rq !== rq)
      }),

    /** Single-choice and non-choice dimensions hold one value; multi-choice adds to the set. */
    setValue: (paperId: string, projectId: string, dimensionId: string, value: DimensionValue) => {
      const multi =
        ctx.vault.manifest.dimensions.find((d) => d.id === dimensionId)?.type === 'multi'
      return editProject(paperId, projectId, 'Set dimension value', (d) => {
        const rest = multi
          ? (d.values[dimensionId] ?? []).filter((v) => v.value !== value.value)
          : []
        d.values[dimensionId] = [...rest, value]
      })
    },

    /** Clears one value of a multi-choice dimension, or all values when `value` is omitted. */
    clearValue: (
      paperId: string,
      projectId: string,
      dimensionId: string,
      value?: DimensionValue['value'],
    ) =>
      editProject(paperId, projectId, 'Clear dimension value', (d) => {
        const left =
          value === undefined ? [] : (d.values[dimensionId] ?? []).filter((v) => v.value !== value)
        if (left.length) d.values[dimensionId] = left
        else delete d.values[dimensionId]
      }),

    setTriage: (
      paperId: string,
      projectId: string,
      decision: TriageDecision['decision'],
      reason?: string,
    ) =>
      editProject(paperId, projectId, `Triage: ${decision}`, (d) => {
        d.triage = { decision, reason, decidedAt: ctx.now() }
      }),

    /** Replaces the paper's markdown notes. Autosave target, so it is not an undo step (the editor has its own undo). */
    async setNotes(paperId: string, notes: string): Promise<void> {
      const paper = await ctx.vault.read('paper', paperId)
      if (!paper) throw new Error(`No paper "${paperId}"`)
      await ctx.vault.write('paper', { ...paper, notes })
    },

    /** Archived papers leave the project's graph; the file and its data stay. */
    archivePaper: (paperId: string, projectId: string, archived = true) =>
      editProject(paperId, projectId, archived ? 'Archive paper' : 'Restore paper', (d) => {
        d.archived = archived || undefined
      }),
  }
}
