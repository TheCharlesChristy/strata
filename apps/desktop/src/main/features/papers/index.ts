import type { Handlers } from '../../ipc'
import { PAPER_COMMANDS, type StrataApi } from '../../../shared/api'
import { forward } from '../forward'
import { session } from '../vault/session'

export const papers: StrataApi['papers'] = {
  ...forward(...PAPER_COMMANDS),
  async list(projectId) {
    const { index } = session()
    await index.idle()
    return index
      .entities('paper')
      .filter((p) => p.projects[projectId] && !p.projects[projectId].archived)
      .map((p) => ({
        id: p.id,
        title: p.title,
        year: p.year ?? null,
        status: p.projects[projectId]!.status,
      }))
      .sort((a, b) => a.title.localeCompare(b.title))
  },
  async get(id) {
    const { index } = session()
    await index.idle()
    return index.entities('paper').find((p) => p.id === id) ?? null
  },
}

export const handlers: Handlers = { papers }
