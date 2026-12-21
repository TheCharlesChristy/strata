import { useEffect, useState } from 'react'
import { Button, Icon } from '@strata/ui'
import { CITATION_STYLES, type CitationStyle, type Settings } from '@shared/api/settings'
import { goBack } from '../../shell/router'
import { toast } from '../../toasts/toasts'
import { AiSettings } from './AiSettings'
import { ConnectorSettings } from './ConnectorSettings'
import { UpdateSettings } from '../update/UpdateSettings'

const looksLikeEmail = (s: string) => s === '' || /^\S+@\S+\.\S+$/.test(s)

/** Settings save as you go: the email on blur, the other fields on change. */
export function SettingsView() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [email, setEmail] = useState('')
  useEffect(
    () =>
      void window.strata.settings.get().then((s) => {
        setSettings(s)
        setEmail(s.contactEmail)
      }),
    [],
  )

  const save = async (patch: Partial<Settings>) => {
    setSettings(await window.strata.settings.set(patch))
    toast('Settings saved')
  }
  const saveEmail = () => {
    const value = email.trim()
    if (value === settings?.contactEmail) return
    if (looksLikeEmail(value)) void save({ contactEmail: value })
    else toast('That does not look like an email address')
  }
  return (
    <section className="route">
      <div className="page settings">
        <header className="page-head">
          <Button variant="quiet" className="page-back" onClick={() => goBack('papers')}>
            <Icon name="back" size={14} /> Back
          </Button>
          <h1>Settings</h1>
        </header>

        <section className="block" aria-labelledby="s-cite">
          <h2 id="s-cite">Citations</h2>
          <div className="row">
            <select
              aria-label="Citation style"
              value={settings?.citationStyle ?? 'apa'}
              onChange={(e) => void save({ citationStyle: e.target.value as CitationStyle })}
            >
              {CITATION_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <p className="hint">Used when you copy a reference to the clipboard.</p>
        </section>

        <UpdateSettings />

        <details className="advanced">
          <summary>Advanced</summary>
          <div className="advanced-body">
            <section className="block" aria-labelledby="s-email">
              <h2 id="s-email">Contact email</h2>
              <input
                type="email"
                aria-label="Contact email"
                value={email}
                placeholder="you@example.org"
                onChange={(e) => setEmail(e.target.value)}
                onBlur={saveEmail}
                onKeyDown={(e) => e.key === 'Enter' && saveEmail()}
              />
              <p className="hint">
                OpenAlex and Unpaywall ask polite clients to identify themselves. It is sent only to
                them and never stored in your project. Lookups work without it but may be slower.
              </p>
            </section>
            <AiSettings />
            <ConnectorSettings />
          </div>
        </details>
      </div>
    </section>
  )
}
