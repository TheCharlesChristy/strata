import { useEffect, useMemo } from 'react'
import type { Edge, GraphData } from '@strata/core'
import { createStore, useStore } from '../lib/store'
import { useRevision } from '../lib/vault'
import { useSelection } from './selection'

const loaded = createStore<GraphData>({ nodes: [], edges: [] })
const ghosts = createStore<GraphData>({ nodes: [], edges: [] })
const colourBy = createStore<string | undefined>(undefined)

/** Dimension id or `rq`; undefined = the project's default. */
export const useColourBy = (): string | undefined => useStore(colourBy)
export const setColourBy = (dimensionId: string | undefined): void => colourBy.set(dimensionId)

/** Transient layer (suggested papers etc.): shown dashed, never written to the vault. Ghost ids start with `ghost:`. */
export const addGhosts = (layer: { nodes: GraphData['nodes']; edges: Edge[] }): void =>
  ghosts.set((g) => ({
    nodes: [...g.nodes.filter((n) => !layer.nodes.some((m) => m.id === n.id)), ...layer.nodes],
    edges: [...g.edges, ...layer.edges],
  }))
export const clearGhosts = (): void => ghosts.set({ nodes: [], edges: [] })

/** The project graph from core plus the transient ghost layer. */
export function useGraph(): GraphData {
  const base = useStore(loaded)
  const extra = useStore(ghosts)
  return useMemo(
    () => ({ nodes: [...base.nodes, ...extra.nodes], edges: [...base.edges, ...extra.edges] }),
    [base, extra],
  )
}

/** Mounted once by the shell: reloads the graph when the project, colour-by or vault changes. */
export function useGraphSync(): void {
  const { projectId } = useSelection()
  const by = useStore(colourBy)
  const revision = useRevision()
  useEffect(() => clearGhosts, [projectId])
  useEffect(() => {
    if (!projectId) return loaded.set({ nodes: [], edges: [] })
    let stale = false
    void window.strata.graph.get(projectId, by).then((g) => !stale && loaded.set(g))
    return () => void (stale = true)
  }, [projectId, by, revision])
}
