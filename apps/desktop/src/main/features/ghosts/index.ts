import { rankRelated, type RelatedWork } from '@strata/core'
import type { Handlers } from '../../ipc'
import type { StrataApi } from '../../../shared/api'
import { net, refreshEmail } from '../import-net/net'
import { session } from '../vault/session'

/** Suggestions of the latest expansions, so "add to inbox" needs only an id. */
const found = new Map<string, RelatedWork>()

export const ghosts: StrataApi['ghosts'] = {
  async expand(projectId, paperId, direction) {
    const { index } = session()
    await index.idle()
    const library = index
      .entities('paper')
      .filter((p) => p.projects[projectId] && !p.projects[projectId].archived)
    const source = library.find((p) => p.id === paperId)
    if (!source) throw new Error(`No paper "${paperId}" in this project`)
    const ref = source.openalexId ?? (source.doi && `doi:${source.doi}`)
    if (!ref)
      throw new Error(
        'This paper has no DOI or OpenAlex id yet, so its citations cannot be looked up',
      )
    await refreshEmail()
    const res = await net[direction](ref)
    if (!res.ok) throw new Error(res.error.message)
    const works = res.value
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
