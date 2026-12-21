import { useEffect, useMemo, useState } from 'react'
import { buildTable, type Paper, type TableData, type VaultManifest } from '@strata/core'
import { useRevision } from '../../lib/vault'
import { useManifest } from '../../stores/manifest'
import { useSelection } from '../../stores/selection'

export interface TableContext {
  projectId: string
  manifest: VaultManifest
  table: TableData
}

/** The selected project's table, reloaded whenever the vault changes; null until a project is open. */
export function useTableData(): TableContext | null {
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
  return useMemo(() => {
    if (!projectId || !manifest) return null
    const input = { rqs: manifest.researchQuestions, dimensions: manifest.dimensions, papers }
    return { projectId, manifest, table: buildTable(input, projectId) }
  }, [projectId, manifest, papers])
}
