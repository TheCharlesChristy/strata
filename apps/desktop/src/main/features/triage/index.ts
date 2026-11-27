import type { Handlers } from '../../ipc'
import type { StrataApi } from '../../../shared/api'
import { session } from '../vault/session'
import { suggestRqs } from './suggest'

export const triage: StrataApi['triage'] = {
  async queue(projectId, keepIds) {
    const { index, vault } = session()
    await index.idle()
    const keep = new Set(keepIds)
    const rqs = vault.manifest.researchQuestions.filter((q) => q.projectId === projectId)
    return index
      .entities('paper')
      .filter((p) => {
        const d = p.projects[projectId]
        return d && !d.archived && (keep.has(p.id) || (!d.triage && d.rqs.length === 0))
      })
      .sort((a, b) => a.addedAt.localeCompare(b.addedAt) || a.id.localeCompare(b.id))
      .map((p) => ({
        id: p.id,
        title: p.title,
        authors: p.authors,
        year: p.year ?? null,
        venue: p.venue ?? null,
        abstract: p.abstract ?? null,
        linked: p.projects[projectId]!.rqs.map((l) => l.rq),
        decision: p.projects[projectId]!.triage?.decision ?? null,
        suggestions: suggestRqs(p, rqs),
      }))
  },
}

export const handlers: Handlers = { triage }
