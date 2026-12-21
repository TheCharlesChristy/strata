import { register } from '../../commands/registry'
import { registerNodeAction } from '../../registries/nodeActions'
import { registerSlot } from '../../registries/slots'
import { getSelection } from '../../stores/selection'
import { SuggestionTray } from './SuggestionTray'
import { addToInbox, clearSuggestions, expandPaper, suggestions } from './suggestions'
import './expand.css'

const selectedId = () => getSelection().nodeIds[0]

for (const [direction, title, id] of [
  ['references', 'Show references', 'expand.references'],
  ['citedBy', 'Show citing papers', 'expand.citing'],
] as const) {
  registerNodeAction({
    id,
    title,
    kinds: ['paper'],
    when: (node) => !node.ghost,
    run: (node) => void expandPaper(node.id, direction),
  })
  register({
    id,
    title: `${title} of selected paper`,
    run: () => void expandPaper(selectedId(), direction),
  })
}
register({ id: 'expand.clear', title: 'Clear ghosts (suggested papers)', run: clearSuggestions })
register({
  id: 'expand.add-to-inbox',
  title: 'Add suggested paper to this project',
  run: () => {
    const item = suggestions.get().find((s) => `ghost:${s.ghost.id}` === selectedId())
    if (item) void addToInbox(item.ghost.id)
  },
})
registerSlot('app.overlay', 'suggestion-tray', SuggestionTray)
