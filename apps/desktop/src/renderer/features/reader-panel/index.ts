import { register } from '../../commands/registry'
import { registerSlot } from '../../registries/slots'
import { ReaderPanel } from './ReaderPanel'
import './reader-panel.css'

registerSlot('reader.panel', 'reader-panel', ReaderPanel)

register({
  id: 'reader-panel.focus-notes',
  title: 'Reader: focus notes',
  run: () => document.getElementById('reader-notes')?.focus(),
})
