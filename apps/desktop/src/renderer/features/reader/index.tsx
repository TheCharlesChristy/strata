import { EmptyState } from '@strata/ui'
import type { RouteDef } from '../../shell/routes'

function ReaderRoute() {
  return (
    <section className="route">
      <EmptyState title="No paper open">
        Open a paper from the graph to read its PDF and highlight evidence for your claims.
      </EmptyState>
    </section>
  )
}

export const route: RouteDef = {
  id: 'reader',
  label: 'Reader',
  icon: 'reader',
  component: ReaderRoute,
  order: 20,
}
