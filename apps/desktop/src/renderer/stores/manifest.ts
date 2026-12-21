import { useEffect } from 'react'
import type { VaultManifest } from '@shared/api'
import { createStore, useStore } from '../lib/store'
import { useRevision } from '../lib/vault'
import { addProject } from '../features/setup/model'
import { getSelection, setProject } from './selection'

const manifest = createStore<VaultManifest | null>(null)

/** strata.json of the open vault (projects, RQs, dimensions); null until loaded. */
export const useManifest = (): VaultManifest | null => useStore(manifest)

/** Mounted once by the shell: keeps the manifest fresh and the selected project valid. */
export function useManifestSync(): void {
  const revision = useRevision()
  useEffect(() => {
    void window.strata.vault.manifest().then((m) => {
      // A folder is a project: when there is none yet, make one named after the folder.
      if (!m.projects.length) {
        void window.strata.papers.saveSetup(addProject(m, m.name).manifest)
        return
      }
      manifest.set(m)
      if (!m.projects.some((p) => p.id === getSelection().projectId))
        setProject(m.projects[0]?.id ?? null)
    })
  }, [revision])
}
