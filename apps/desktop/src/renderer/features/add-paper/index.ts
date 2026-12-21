import { register } from '../../commands/registry'
import { registerNodeAction } from '../../registries/nodeActions'
import { registerSlot } from '../../registries/slots'
import { AddPaperDialog } from './AddPaperDialog'
import { fetchOpenAccessPdf } from './followUp'
import { openAddPaper } from './state'
import './add-paper.css'

register({ id: 'add-paper', title: 'Add papers', shortcut: 'Mod+N', run: () => openAddPaper() })
register({
  id: 'add-paper.file',
  title: 'Import papers from file',
  run: () => openAddPaper('file'),
})
registerSlot('app.overlay', 'add-paper', AddPaperDialog)
registerNodeAction({
  id: 'add-paper.fetch-pdf',
  title: 'Fetch open-access PDF',
  kinds: ['paper'],
  when: (n) => !n.ghost,
  run: (n) => void fetchOpenAccessPdf(n.id.slice('paper:'.length)),
})
