import { useEffect } from 'react'
import type { VaultManifest } from '@shared/api'
import { createStore, useStore } from '../lib/store'
import { useRevision } from '../lib/vault'
import { getSelection, setProject } from './selection'

const manifest = createStore<VaultManifest | null>(null)

/** strata.json of the open vault (projects, RQs, dimensions); null until loaded. */
export const useManifest = (): VaultManifest | null => useStore(manifest)

/** Mounted once by the shell: keeps the manifest fresh and the selected project valid. */
export function useManifestSync(): void {
  const revision = useRevision()
  useEffect(() => {
    void window.strata.vault.manifest().then((m) => {
      manifest.set(m)
      if (!m.projects.some((p) => p.id === getSelection().projectId))
        setProject(m.projects[0]?.id ?? null)
    })
  }, [revision])
}
