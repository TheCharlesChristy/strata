import { register } from '../commands/registry'
import { getSelection } from '../stores/selection'
import { toast } from '../toasts/toasts'
import { download } from './ExportControls'

/** Copies the paper as a reference in the citation style chosen in Settings (L-10). */
export async function copyCitation(paperId: string) {
  const { citationStyle } = await window.strata.settings.get()
  const text = await window.strata.importFiles.format([paperId], citationStyle)
  await navigator.clipboard.writeText(text)
  toast('Citation copied')
}

/** The selected paper node, else the paper open in the reader. */
function currentPaper(): string | undefined {
  const { nodeIds, paperId } = getSelection()
  const node = nodeIds[0]
  return node?.startsWith('paper:') ? node.slice('paper:'.length) : (paperId ?? undefined)
}

register({
  id: 'paper.copy-citation',
  title: 'Copy citation of paper',
  run() {
    const id = currentPaper()
    if (id) void copyCitation(id)
  },
})

register({
  id: 'project.export-bibtex',
  title: 'Export project papers as BibTeX',
  async run() {
    const { projectId } = getSelection()
    if (!projectId) return
    const papers = await window.strata.papers.list(projectId)
    const bib = await window.strata.importFiles.format(
      papers.map((p) => p.id),
      'bibtex',
    )
    download('references.bib', bib, 'application/x-bibtex')
    toast(`Exported ${papers.length} references as BibTeX`)
  },
})
