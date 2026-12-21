import { useEffect, useMemo } from 'react'
import type { Edge, GraphData } from '@strata/core'
import { createStore, useStore } from '../lib/store'
import { useRevision } from '../lib/vault'
import { useSelection } from './selection'

const loaded = createStore<GraphData>({ nodes: [], edges: [] })
const ghosts = createStore<GraphData>({ nodes: [], edges: [] })
const status = createStore<'loading' | 'ready' | 'error'>('loading')
const attempt = createStore(0)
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

/** Papers waiting in the inbox of the current project. */
export function useInboxCount(): number {
  const { nodes } = useGraph()
  return useMemo(
    () => nodes.filter((n) => n.kind === 'paper' && n.inbox && !n.ghost).length,
    [nodes],
  )
}

/** Whether the graph for the current project has loaded; `ready` also covers "no project". */
export const useGraphStatus = (): 'loading' | 'ready' | 'error' => useStore(status)
/** Tries the failed load again. */
export const retryGraph = (): void => attempt.set((n) => n + 1)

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
  const tries = useStore(attempt)
  useEffect(() => clearGhosts, [projectId])
  // Only a project switch shows the loading state; later reloads keep the old graph until the new one arrives.
  useEffect(() => {
    loaded.set({ nodes: [], edges: [] })
    status.set(projectId ? 'loading' : 'ready')
  }, [projectId])
  useEffect(() => {
    if (!projectId) return
    let stale = false
    window.strata.graph.get(projectId, by).then(
      (g) => {
        if (stale) return
        loaded.set(g)
        status.set('ready')
      },
      () => !stale && status.set('error'),
    )
    return () => void (stale = true)
  }, [projectId, by, revision, tries])
}
