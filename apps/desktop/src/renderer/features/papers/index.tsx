import type { RouteDef } from '../../shell/routes'
import { PapersScreen } from './PapersScreen'

export const route: RouteDef = {
  id: 'papers',
  label: 'Papers',
  hint: 'Every paper in this project: search, tag and open them',
  icon: 'papers',
  component: PapersScreen,
  order: 10,
  nav: true,
}
