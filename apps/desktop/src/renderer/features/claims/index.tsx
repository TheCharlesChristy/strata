import { register } from '../../commands/registry'
import { registerNodeAction } from '../../registries/nodeActions'
import { registerSlot } from '../../registries/slots'
import { getSelection } from '../../stores/selection'
import { ClaimDialog, openClaimDialog } from './ClaimDialog'
import './claims.css'

register({
  id: 'claim.new',
  title: 'New claim',
  shortcut: 'Mod+Shift+C',
  // A selected research question is pre-ticked.
  run: () => {
    const selected = getSelection().nodeIds[0]
    openClaimDialog(selected?.startsWith('rq:') ? selected.slice('rq:'.length) : undefined)
  },
})
registerNodeAction({
  id: 'claim.new-for-rq',
  title: 'New claim for this question',
  kinds: ['rq'],
  run: (node) => openClaimDialog(node.id.slice('rq:'.length)),
})
registerSlot('app.overlay', 'claim-dialog', ClaimDialog)
