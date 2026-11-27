import { register } from '../../commands/registry'
import { registerSlot } from '../../registries/slots'
import { CommandPalette, togglePalette } from './CommandPalette'
import './palette.css'

register({
  id: 'palette.open',
  title: 'Open command palette',
  shortcut: 'Mod+K',
  run: togglePalette,
})
registerSlot('app.overlay', 'palette', CommandPalette)
