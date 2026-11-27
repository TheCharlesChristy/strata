import { useEffect, useState } from 'react'
import type { RouteDef } from '../../shell/routes'
import { toast } from '../../toasts/toasts'

function SettingsRoute() {
  const [email, setEmail] = useState('')
  useEffect(() => void window.strata.settings.get().then((s) => setEmail(s.contactEmail)), [])

  const save = async () => {
    await window.strata.settings.set({ contactEmail: email.trim() })
    toast('Settings saved')
  }

  return (
    <section className="route route-form">
      <h1>Settings</h1>
      <label>
        Contact email
        <input
          type="email"
          value={email}
          placeholder="you@example.org"
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void save()}
        />
        <small>
          Sent to OpenAlex and Unpaywall so they can reach you if your requests misbehave. Stored
          only on this computer.
        </small>
      </label>
      <button className="btn btn-primary" onClick={() => void save()}>
        Save
      </button>
    </section>
  )
}

export const route: RouteDef = {
  id: 'settings',
  label: 'Settings',
  icon: 'settings',
  component: SettingsRoute,
  order: 50,
}
