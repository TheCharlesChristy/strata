import type { RouteDef } from '../../shell/routes'
import { PapersScreen } from './PapersScreen'

export const route: RouteDef = {
  id: 'papers',
  label: 'Papers',
  icon: 'papers',
  component: PapersScreen,
  order: 10,
  nav: true,
}
