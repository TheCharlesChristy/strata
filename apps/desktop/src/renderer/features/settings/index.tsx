import { register } from '../../commands/registry'
import type { RouteDef } from '../../shell/routes'
import { toast } from '../../toasts/toasts'
import { SettingsView } from './SettingsView'
import './settings.css'

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

// Housekeeping lives in the command palette (Ctrl+K), not on a screen.
register({
  id: 'vault.backup',
  title: 'Back up project (zip)…',
  run: async () => {
    try {
      const path = await window.strata.vault.backup()
      if (path) toast(`Backup saved to ${path}`)
    } catch (err) {
      toast(message(err))
    }
  },
})
register({
  id: 'vault.repair',
  title: 'Rebuild index and check for conflicts',
  run: async () => {
    try {
      const r = await window.strata.vault.repair()
      toast(
        r.conflicts.length
          ? `Index rebuilt (${r.papers} papers). Conflicting copies to settle: ${r.conflicts.join(', ')}`
          : `Index rebuilt (${r.papers} papers). No conflicting copies found`,
      )
    } catch (err) {
      toast(message(err))
    }
  },
})

export const route: RouteDef = {
  id: 'settings',
  label: 'Settings',
  icon: 'settings',
  component: SettingsView,
  order: 50,
  parent: 'settings',
}
