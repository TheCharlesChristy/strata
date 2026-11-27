import { useEffect, useState } from 'react'
import { Button } from '@strata/ui'
import type { VaultInfo } from '@shared/api'
import { useCommands } from '../../commands/registry'
import { setVault } from '../../lib/vault'
import { toast } from '../../toasts/toasts'

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

/** Shown until a vault is open: create, open, or pick a recent one. */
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
    { id: 'vault.open', title: 'Open vault…', shortcut: 'Mod+O', run: () => void open() },
  ])

  return (
    <div className="welcome">
      <h1>Strata</h1>
      <p>A local-first map of your literature. Your vault is a plain folder you own.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void create()
        }}
      >
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name your first vault"
          aria-label="Vault name"
        />
        <Button variant="primary" type="submit" disabled={!name.trim()}>
          Create vault
        </Button>
        <Button type="button" onClick={() => void open()}>
          Open vault
        </Button>
      </form>
      {recent.length > 0 && (
        <section aria-label="Recent vaults">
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
    </div>
  )
}
