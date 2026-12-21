import { registerSlot } from '../../registries/slots'
import type { RouteDef } from '../../shell/routes'
import { InboxPill } from './InboxPill'
import { TriageScreen } from './TriageScreen'
import './triage.css'

registerSlot('graph.bottom', 'inbox-pill', InboxPill)

export const route: RouteDef = {
  id: 'triage',
  label: 'Review',
  icon: 'inbox',
  component: TriageScreen,
  order: 35,
  parent: 'papers',
}
