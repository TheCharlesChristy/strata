import { useEffect, useState } from 'react'
import { Button } from '@strata/ui'
import {
  CITATION_STYLES,
  THEMES,
  type CitationStyle,
  type Settings,
  type Theme,
} from '@shared/api/settings'
import { useCommands } from '../../commands/registry'
import { setVault, useVault } from '../../lib/vault'
import { useManifest } from '../../stores/manifest'
import { toast } from '../../toasts/toasts'
import { AiSettings } from './AiSettings'
import { ConnectorSettings } from './ConnectorSettings'
import { ReadAloudSettings } from './ReadAloudSettings'

const looksLikeEmail = (s: string) => s === '' || /^\S+@\S+\.\S+$/.test(s)

/** Settings save as you go: the email on blur, the other fields on change. */
export function SettingsView() {
  const vault = useVault()
  const [settings, setSettings] = useState<Settings | null>(null)
  const [email, setEmail] = useState('')
  const projects = useManifest()?.projects ?? []
  const [projectId, setProjectId] = useState('')
  const exportId = projectId || projects[0]?.id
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

  const run = async (job: () => Promise<string | null>, verb: string) => {
    try {
      const path = await job()
      if (path) toast(`${verb} ${path}`)
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err))
    }
  }
  const backup = () => run(() => window.strata.vault.backup(), 'Backup saved to')
  const exportProject = (format: 'json' | 'csv') =>
    exportId
      ? run(() => window.strata.vault.exportProject(exportId, format), 'Exported to')
      : Promise.resolve()
  const repair = async () => {
    try {
      const r = await window.strata.vault.repair()
      toast(
        r.conflicts.length
          ? `Index rebuilt (${r.papers} papers). Conflicting copies to settle: ${r.conflicts.join(', ')}`
          : `Index rebuilt (${r.papers} papers). No conflicting copies found`,
      )
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err))
    }
  }

  useCommands([
    { id: 'vault.backup', title: 'Back up vault (zip)…', run: () => void backup() },
    {
      id: 'vault.repair',
      title: 'Rebuild index and check for conflicts',
      run: () => void repair(),
    },
  ])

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
        <h2>Data</h2>
        <small>
          Backup zips every file in the vault. Repair rebuilds the search index from the files and
          lists copies your sync tool set aside after an edit clash, so you can keep the right one.
        </small>
        <div className="settings-row">
          <Button onClick={() => void backup()}>Back up vault…</Button>
          <Button onClick={() => void repair()}>Rebuild index and check</Button>
        </div>
        {projects.length > 0 && (
          <div className="settings-row">
            <select
              aria-label="Project to export"
              value={exportId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <Button onClick={() => void exportProject('json')}>JSON</Button>
            <Button onClick={() => void exportProject('csv')}>CSV</Button>
          </div>
        )}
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
        <select
          aria-label="Theme"
          value={settings?.theme ?? 'system'}
          onChange={(e) => void save({ theme: e.target.value as Theme })}
        >
          {THEMES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <small>Light or dark, or follow your system setting.</small>
      </div>

      <ReadAloudSettings settings={settings} save={save} />
      <ConnectorSettings />
      <AiSettings />
    </section>
  )
}
