import { register } from '../../commands/registry'
import { registerSlot } from '../../registries/slots'
import { getSelection } from '../../stores/selection'
import { toast } from '../../toasts/toasts'
import { CodingPalette, openCodingPalette } from './CodingPalette'

/** Selected paper nodes, or the paper open in the reader. */
function selectedPapers(): string[] {
  const { nodeIds, paperId } = getSelection()
  const ids = nodeIds.filter((id) => id.startsWith('paper:')).map((id) => id.slice('paper:'.length))
  return ids.length ? ids : paperId ? [paperId] : []
}

register({
  id: 'coding.open',
  title: 'Code selected papers…',
  shortcut: 'Mod+.',
  run() {
    const papers = selectedPapers()
    if (papers.length) openCodingPalette(papers)
    else toast('Select a paper first, then press Ctrl+. to code it')
  },
})
registerSlot('app.overlay', 'coding-palette', CodingPalette)
