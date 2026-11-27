import { EmptyState } from '@strata/ui'
import type { RouteDef } from '../../shell/routes'

function SetupRoute() {
  return (
    <section className="route">
      <EmptyState title="Nothing to set up yet">
        Define your research questions and the dimensions you want to compare papers on.
      </EmptyState>
    </section>
  )
}

export const route: RouteDef = {
  id: 'setup',
  label: 'Setup',
  icon: 'setup',
  component: SetupRoute,
  order: 40,
}
