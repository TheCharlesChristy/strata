import { register } from '../../commands/registry'
import { registerSlot } from '../../registries/slots'
import type { RouteDef } from '../../shell/routes'
import { navigate } from '../../shell/router'
import { InboxPill } from './InboxPill'
import { TriageScreen } from './TriageScreen'
import './triage.css'

register({ id: 'open-triage', title: 'Open triage', run: () => navigate('triage') })
registerSlot('graph.bottom', 'inbox-pill', InboxPill)

export const route: RouteDef = {
  id: 'triage',
  label: 'Inbox',
  icon: 'inbox',
  component: TriageScreen,
  order: 30,
}
