import { EmptyState } from '@strata/ui'
import type { RouteDef } from '../../shell/routes'

function GraphRoute() {
  return (
    <section className="route">
      <EmptyState title="Your graph is empty">
        Import papers to see them as connected nodes: research questions, papers, claims and
        concepts.
      </EmptyState>
    </section>
  )
}

export const route: RouteDef = {
  id: 'graph',
  label: 'Graph',
  icon: 'graph',
  component: GraphRoute,
  order: 10,
}
