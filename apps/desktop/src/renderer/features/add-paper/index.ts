import { register } from '../../commands/registry'
import { registerSlot } from '../../registries/slots'
import { AddPaperDialog } from './AddPaperDialog'
import { openAddPaper } from './state'
import './add-paper.css'

register({ id: 'add-paper', title: 'Add paper', shortcut: 'Mod+N', run: () => openAddPaper() })
register({
  id: 'add-paper.file',
  title: 'Import papers from file',
  run: () => openAddPaper('file'),
})
registerSlot('app.overlay', 'add-paper', AddPaperDialog)
