import type { RouteDef } from '../../shell/routes'
import { SettingsView } from './SettingsView'
import './settings.css'

export const route: RouteDef = {
  id: 'settings',
  label: 'Settings',
  icon: 'settings',
  component: SettingsView,
  order: 50,
  parent: 'settings',
}
