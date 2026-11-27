import { useEffect, useMemo, useState } from 'react'
import type { Paper, ViewInput } from '@strata/core'
import { useRevision } from '../../lib/vault'
import { useManifest } from '../../stores/manifest'
import { useSelection } from '../../stores/selection'

/** The selected project's papers with its RQs and dimensions, reloaded whenever the vault changes. */
export function useMatrixInput(): { projectId: string; input: ViewInput } | null {
  const { projectId } = useSelection()
  const manifest = useManifest()
  const revision = useRevision()
  const [papers, setPapers] = useState<Paper[]>([])
  useEffect(() => {
    if (!projectId) return setPapers([])
    let stale = false
    void window.strata.views.papers(projectId).then((p) => !stale && setPapers(p))
    return () => void (stale = true)
  }, [projectId, revision])
  return useMemo(
    () =>
      projectId && manifest
        ? {
            projectId,
            input: { rqs: manifest.researchQuestions, dimensions: manifest.dimensions, papers },
          }
        : null,
    [projectId, manifest, papers],
  )
}
