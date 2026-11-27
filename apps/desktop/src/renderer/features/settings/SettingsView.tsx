import { useEffect, useState } from 'react'
import { Button } from '@strata/ui'
import { CITATION_STYLES, type CitationStyle, type Settings } from '@shared/api/settings'
import { setVault, useVault } from '../../lib/vault'
import { toast } from '../../toasts/toasts'

const looksLikeEmail = (s: string) => s === '' || /^\S+@\S+\.\S+$/.test(s)

/** Settings save as you go: the email on blur, the other fields on change. */
export function SettingsView() {
  const vault = useVault()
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
  const changeVault = async () => {
    try {
      const path = await window.strata.vault.choose()
      if (path) setVault(await window.strata.vault.open(path))
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <section className="route settings">
      <h1>Settings</h1>

      <div className="settings-section">
        <h2>Vault</h2>
        <p className="settings-value" title={vault?.path}>
          {vault ? `${vault.name} — ${vault.path}` : 'No vault open'}
        </p>
        <small>Your library is a plain folder you own. Switching closes this one.</small>
        <Button onClick={() => void changeVault()}>Open another vault…</Button>
      </div>

      <div className="settings-section">
        <h2>Contact email</h2>
        <input
          type="email"
          aria-label="Contact email"
          value={email}
          placeholder="you@example.org"
          onChange={(e) => setEmail(e.target.value)}
          onBlur={saveEmail}
          onKeyDown={(e) => e.key === 'Enter' && saveEmail()}
        />
        <small>
          OpenAlex and Unpaywall ask polite clients to identify themselves so they can reach you
          instead of blocking you if a request misbehaves. It is sent only to them, never stored in
          your vault, and lookups work without it but may be slower.
        </small>
      </div>

      <div className="settings-section">
        <h2>Citation style</h2>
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
        <small>Used when you copy a reference to the clipboard.</small>
      </div>

      <div className="settings-section">
        <h2>Appearance</h2>
        <p className="settings-value">Light</p>
        <small>A dark theme may come later.</small>
      </div>

      <div className="settings-section settings-ai">
        <h2>AI — coming later</h2>
        <small>
          Strata works fully without AI. If suggestions arrive, they will be optional, show their
          reasoning and need your confirmation. Nothing here is active and nothing is sent anywhere.
        </small>
      </div>
    </section>
  )
}
