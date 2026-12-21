import { useEffect, useState } from 'react'
import { Button } from '@strata/ui'
import type { InstallResult, UpdateInfo } from '@shared/api/update'

type Busy = 'checking' | 'installing' | null

/** Settings → Updates: what version you have, whether a newer one exists, and one button to get it. */
export function UpdateSettings() {
  const [info, setInfo] = useState<UpdateInfo | null>(null)
  const [busy, setBusy] = useState<Busy>(null)
  const [result, setResult] = useState<InstallResult | null>(null)

  const checkNow = async () => {
    setBusy('checking')
    setResult(null)
    try {
      setInfo(await window.strata.update.check())
    } finally {
      setBusy(null)
    }
  }
  useEffect(() => void checkNow(), [])

  const installNow = async () => {
    setBusy('installing')
    try {
      setResult(await window.strata.update.install())
    } catch (err) {
      setResult({ ok: false, restart: false, message: String(err) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="block" aria-labelledby="s-update">
      <h2 id="s-update">Updates</h2>
      <p className="row update-status" role="status">
        {busy === 'checking'
          ? 'Checking for updates…'
          : busy === 'installing'
            ? 'Downloading and installing…'
            : result
              ? result.message
              : !info
                ? ''
                : info.error
                  ? info.error
                  : info.available
                    ? `Strata ${info.latest} is available. You have ${info.current}.`
                    : `Strata ${info.current} is up to date.`}
      </p>
      <div className="row">
        {result?.ok && result.restart ? (
          <Button variant="primary" onClick={() => void window.strata.update.restart()}>
            Restart Strata
          </Button>
        ) : info?.available && info.installKind !== 'source' ? (
          <Button variant="primary" disabled={!!busy} onClick={() => void installNow()}>
            Install {info.latest}
          </Button>
        ) : (
          <Button disabled={!!busy} onClick={() => void checkNow()}>
            Check for updates
          </Button>
        )}
        {info?.url && info.available && (
          <a href={info.url} target="_blank" rel="noreferrer">
            What&apos;s new
          </a>
        )}
      </div>
      <p className="hint">
        {info?.installKind === 'source'
          ? 'This copy runs from the source code. Update it with git pull, then pnpm install.'
          : 'Installing asks for your computer password. In a terminal, strata update does the same.'}
      </p>
    </section>
  )
}
