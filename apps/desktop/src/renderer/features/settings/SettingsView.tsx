import { useEffect, useState } from 'react'
import { Button, Icon } from '@strata/ui'
import { CITATION_STYLES, type CitationStyle, type Settings } from '@shared/api/settings'
import { useCommands } from '../../commands/registry'
import { setVault, useVault } from '../../lib/vault'
import { goBack } from '../../shell/router'
import { useManifest } from '../../stores/manifest'
import { toast } from '../../toasts/toasts'
import { AiSettings } from './AiSettings'
import { ConnectorSettings } from './ConnectorSettings'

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
    { id: 'vault.backup', title: 'Back up library (zip)…', run: () => void backup() },
    {
      id: 'vault.repair',
      title: 'Rebuild index and check for conflicts',
      run: () => void repair(),
    },
  ])

  return (
    <section className="route">
      <div className="page settings">
        <header className="page-head">
          <Button variant="quiet" className="page-back" onClick={() => goBack('papers')}>
            <Icon name="back" size={14} /> Back
          </Button>
          <h1>Settings</h1>
        </header>

        <section className="block" aria-labelledby="s-library">
          <h2 id="s-library">Library</h2>
          <p className="settings-value" title={vault?.path}>
            <strong>{vault?.name ?? 'No library open'}</strong>
            {vault && <span className="hint"> {vault.path}</span>}
          </p>
          <p className="hint">
            Your library is a plain folder you own, with one file per paper. Back it up by copying
            the folder, or make a zip here.
          </p>
          <div className="row">
            <Button onClick={() => void backup()}>Back up…</Button>
            <Button onClick={() => void changeVault()}>Open another library…</Button>
          </div>
        </section>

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

        {projects.length > 0 && (
          <section className="block" aria-labelledby="s-export">
            <h2 id="s-export">Export a project</h2>
            <div className="row">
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
          </section>
        )}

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
                them and never stored in your library. Lookups work without it but may be slower.
              </p>
            </section>
            <section className="block" aria-labelledby="s-repair">
              <h2 id="s-repair">Repair</h2>
              <p className="hint">
                Rebuilds the search index from your files and lists copies your sync tool set aside
                after an edit clash, so you can keep the right one.
              </p>
              <div className="row">
                <Button onClick={() => void repair()}>Rebuild index and check</Button>
              </div>
            </section>
            <AiSettings />
            <ConnectorSettings />
          </div>
        </details>
      </div>
    </section>
  )
}
