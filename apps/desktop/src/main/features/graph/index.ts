import type { Handlers } from '../../ipc'
import { buildGraph } from '@strata/core'
import type { StrataApi } from '../../../shared/api'
import type { LayoutPositions } from '../../../shared/api/graph'
import { readJson, writeJson } from '../../jsonStore'
import { openVault, session } from '../vault/session'

/** userData/graph-layouts.json: vault path -> `<projectId>|<lens>` -> positions. Layout is a view concern, not vault data. */
const FILE = 'graph-layouts.json'
type Store = Record<string, Record<string, LayoutPositions>>

const slot = (projectId: string, lens: string) => `${projectId}|${lens}`
const vaultPath = () => openVault()?.path ?? ''

export const graph: StrataApi['graph'] = {
  async get(projectId, colourBy) {
    const { index, vault } = session()
    await index.idle()
    return buildGraph(
      {
        ...vault.manifest,
        papers: index.entities('paper'),
        claims: index.entities('claim'),
        concepts: index.entities('concept'),
      },
      projectId,
      { colourBy },
    )
  },

  async layout(projectId, lens) {
    const store = await readJson<Store>(FILE, {})
    return store[vaultPath()]?.[slot(projectId, lens)] ?? {}
  },

  async saveLayout(projectId, lens, positions) {
    const store = await readJson<Store>(FILE, {})
    const path = vaultPath()
    store[path] = { ...store[path], [slot(projectId, lens)]: positions }
    await writeJson(FILE, store)
  },
}

export const handlers: Handlers = { graph }
