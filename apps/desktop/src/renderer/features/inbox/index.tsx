import { EmptyState } from '@strata/ui'
import type { RouteDef } from '../../shell/routes'

function InboxRoute() {
  return (
    <section className="route">
      <EmptyState title="Inbox is clear">
        Papers you add land here to be triaged: keep, skip or file under a research question.
      </EmptyState>
    </section>
  )
}

export const route: RouteDef = { id: 'inbox', label: 'Inbox', icon: 'inbox', component: InboxRoute }
