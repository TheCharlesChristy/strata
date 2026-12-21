import { useEffect, useState } from 'react'
import { Button } from '@strata/ui'
import type { VaultInfo } from '@shared/api'
import { useCommands } from '../../commands/registry'
import { setVault } from '../../lib/vault'
import { toast } from '../../toasts/toasts'

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

/** Shown until a project is open: name a new one, or open one you already have. */
export function Welcome() {
  const [name, setName] = useState('')
  const [recent, setRecent] = useState<VaultInfo[]>([])
  useEffect(() => void window.strata.vault.recent().then(setRecent), [])

  const attempt = async (fn: () => Promise<VaultInfo | null>) => {
    try {
      const info = await fn()
      if (info) setVault(info)
    } catch (err) {
      toast(message(err))
    }
  }
  const open = (path?: string) =>
    attempt(async () => {
      const p = path ?? (await window.strata.vault.choose())
      return p ? window.strata.vault.open(p) : null
    })
  const create = () =>
    attempt(async () => {
      const parent = await window.strata.vault.choose()
      return parent ? window.strata.vault.create({ parent, name }) : null
    })

  useCommands([
    { id: 'vault.open', title: 'Open project folder…', shortcut: 'Mod+O', run: () => void open() },
  ])

  return (
    <div className="welcome">
      <div className="welcome-card">
        <div>
          <h1>Strata</h1>
          <p>
            Keep track of the papers you read and how they answer your questions. Each project is a
            plain folder on your computer.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) void create()
          }}
        >
          <label>
            Name your project
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. LLMs in code review"
              aria-label="Project name"
            />
          </label>
          <Button variant="primary" type="submit" disabled={!name.trim()}>
            Create project
          </Button>
        </form>
        <ol className="welcome-steps" aria-label="How it works">
          <li>
            <strong>Add papers</strong> by DOI, link, PDF or BibTeX.
          </li>
          <li>
            <strong>Review</strong> each new paper: include or exclude it.
          </li>
          <li>
            <strong>Read</strong> and tag it with your questions and categories.
          </li>
          <li>
            <strong>See the map</strong> of what you have and where the gaps are.
          </li>
        </ol>
        {recent.length > 0 && (
          <section aria-label="Recent projects">
            <h2>Recent</h2>
            <ul>
              {recent.map((v) => (
                <li key={v.path}>
                  <button onClick={() => void open(v.path)}>
                    <strong>{v.name}</strong>
                    <span>{v.path}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p>
          Already have one?{' '}
          <button className="link-btn" onClick={() => void open()}>
            Open a project folder
          </button>
        </p>
      </div>
    </div>
  )
}
