import { useEffect, useState } from 'react'
import { Button } from '@strata/ui'
import { AI_MODELS, type AiModel, type AiStatus } from '@shared/api/ai'
import { toast } from '../../toasts/toasts'

/**
 * Claude, off by default. The key goes straight to main, which stores it encrypted and never sends
 * it back; this view only learns whether one is stored.
 */
export function AiSettings() {
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => void window.strata.ai.status().then(setStatus), [])

  const run = async (job: () => Promise<AiStatus>, done: string) => {
    try {
      setStatus(await job())
      toast(done)
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err))
    }
  }
  const saveKey = async () => {
    await run(() => window.strata.ai.setKey(key), 'API key saved')
    setKey('')
  }
  const test = async () => {
    setBusy(true)
    const r = await window.strata.ai
      .test()
      .catch((e: Error) => ({ ok: false as const, message: e.message }))
    setBusy(false)
    toast(r.ok ? 'Claude is connected' : r.message)
  }

  if (!status) return null
  return (
    <div className="block settings-ai">
      <h2>AI: Claude</h2>
      <p className="hint">
        Optional. When on, Claude can summarise a paper and suggest category values with a
        supporting quote. Only the paper you ask about is sent to Anthropic: its title, authors,
        abstract and PDF. Summaries are kept apart from your notes, and every suggestion waits for
        you to accept it.
      </p>

      <label className="settings-check">
        <input
          type="checkbox"
          checked={status.enabled}
          onChange={(e) =>
            void run(
              () => window.strata.ai.configure({ enabled: e.target.checked }),
              e.target.checked ? 'AI features on' : 'AI features off',
            )
          }
        />
        Use Claude in Strata
      </label>

      <label className="settings-field">
        <span>Anthropic API key</span>
        {status.hasKey ? (
          <span className="settings-row">
            <span className="settings-value">A key is saved</span>
            <Button
              onClick={() => void run(() => window.strata.ai.setKey(null), 'API key removed')}
            >
              Remove key
            </Button>
          </span>
        ) : (
          <span className="settings-row">
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-ant-…"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && key.trim() && void saveKey()}
            />
            <Button variant="primary" disabled={!key.trim()} onClick={() => void saveKey()}>
              Save key
            </Button>
          </span>
        )}
        <p className="hint">
          Create one at console.anthropic.com. Usage is billed to your Anthropic account.{' '}
          {status.secureStorage
            ? 'The key is stored encrypted with your system keychain.'
            : 'This system has no keychain, so the key is stored only lightly protected on this computer.'}
        </p>
      </label>

      <label className="settings-field">
        <span>Model</span>
        <select
          value={status.model}
          onChange={(e) =>
            void run(
              () => window.strata.ai.configure({ model: e.target.value as AiModel }),
              'Model saved',
            )
          }
        >
          {AI_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label} ({m.hint})
            </option>
          ))}
        </select>
      </label>

      <span className="settings-row">
        <Button disabled={!status.enabled || !status.hasKey || busy} onClick={() => void test()}>
          {busy ? 'Testing…' : 'Test connection'}
        </Button>
      </span>
    </div>
  )
}
