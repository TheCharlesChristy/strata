import { fetchRelated, rankRelated, type RelatedWork } from '@strata/core'
import type { Handlers } from '../../ipc'
import type { Settings, StrataApi } from '../../../shared/api'
import { readJson } from '../../jsonStore'
import { session } from '../vault/session'

/** Suggestions of the latest expansions, so "add to inbox" needs only an id. */
const found = new Map<string, RelatedWork>()

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`OpenAlex answered ${res.status}`)
  return res.json()
}

export const ghosts: StrataApi['ghosts'] = {
  async expand(projectId, paperId, direction) {
    const { index } = session()
    await index.idle()
    const library = index
      .entities('paper')
      .filter((p) => p.projects[projectId] && !p.projects[projectId].archived)
    const source = library.find((p) => p.id === paperId)
    if (!source) throw new Error(`No paper "${paperId}" in this project`)
    const { contactEmail } = await readJson<Partial<Settings>>('settings.json', {})
    const works = await fetchRelated(fetchJson, contactEmail ?? '', source, direction)
    for (const w of works) found.set(w.openalexId, w)
    return rankRelated(works, library, source, direction)
  },

  async addToInbox(projectId, ghostId) {
    const w = found.get(ghostId)
    if (!w) throw new Error('This suggestion has expired; expand the paper again')
    const { title, authors, year, venue, doi, openalexId } = w
    return session().commands.addPaper({ title, authors, year, venue, doi, openalexId }, projectId)
  },
}

export const handlers: Handlers = { ghosts }
