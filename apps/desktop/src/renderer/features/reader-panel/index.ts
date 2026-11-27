import { register } from '../../commands/registry'
import { registerSlot } from '../../registries/slots'
import { getSelection } from '../../stores/selection'
import { setStatus, STATUSES } from './actions'
import { ReaderPanel } from './ReaderPanel'
import './reader-panel.css'

registerSlot('reader.panel', 'reader-panel', ReaderPanel)

for (const { status, label } of STATUSES)
  register({
    id: `reader-panel.status.${status}`,
    title: `Reader: mark paper as ${label.toLowerCase()}`,
    run() {
      const { paperId, projectId } = getSelection()
      if (paperId && projectId) void setStatus(paperId, projectId, status)
    },
  })

register({
  id: 'reader-panel.focus-notes',
  title: 'Reader: focus notes',
  run: () => document.getElementById('reader-notes')?.focus(),
})
