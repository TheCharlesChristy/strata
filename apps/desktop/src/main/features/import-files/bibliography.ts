import { bibliography } from '@strata/core'
import { nodeFs } from '../vault/nodeFs'
import { onSessionOpen, openVault } from '../vault/session'

const DEBOUNCE_MS = 800

/**
 * Keeps `project.bib` and `project.json` (CSL) at the vault root in step with the library:
 * regenerated shortly after the last paper change, and only written when the text differs.
 * They list every paper that is not archived in all of its projects.
 */
export function watchBibliography(): void {
  onSessionOpen((s) => {
    let timer: NodeJS.Timeout | undefined
    let last = ''
    const run = async () => {
      if (openVault()?.path !== s.info.path) return
      const papers = (await s.vault.readAll('paper')).filter((p) => {
        const data = Object.values(p.projects)
        return data.length === 0 || data.some((d) => !d.archived)
      })
      papers.sort((a, b) => a.id.localeCompare(b.id))
      const { bib, json } = await bibliography(papers)
      if (bib + json === last) return
      last = bib + json
      const fs = nodeFs(s.info.path)
      await fs.writeText('project.bib', bib)
      await fs.writeText('project.json', json)
    }
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(() => void run().catch(() => {}), DEBOUNCE_MS)
    }
    s.vault.onChange((c) => c.kind === 'paper' && schedule())
    schedule()
  })
}
