import { useEffect, useState } from 'react'
import { Button } from '@strata/ui'
import type { Settings } from '@shared/api/settings'
import { VOICES, type Voice } from '@shared/api/speech'

const RATES = [0.8, 0.9, 1, 1.1, 1.25, 1.5]
const mb = (bytes: number) => `${Math.round(bytes / 1e6)} MB`

interface Props {
  settings: Settings | null
  save(patch: Partial<Settings>): Promise<void>
}

/** Voice and speed for Listen in the reader and inbox; the model's download can be removed. */
export function ReadAloudSettings({ settings, save }: Props) {
  const [size, setSize] = useState<number | null>(null)
  useEffect(() => void window.strata.speech.cacheSize().then(setSize), [])
  const remove = async () => {
    await window.strata.speech.clearCache()
    setSize(0)
  }

  return (
    <div className="settings-section">
      <h2>Read aloud</h2>
      <label className="settings-field">
        <span>Voice</span>
        <select
          value={settings?.voice ?? 'af_heart'}
          onChange={(e) => void save({ voice: e.target.value as Voice })}
        >
          {VOICES.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      <label className="settings-field">
        <span>Speed</span>
        <select
          value={settings?.speechRate ?? 1}
          onChange={(e) => void save({ speechRate: Number(e.target.value) })}
        >
          {RATES.map((r) => (
            <option key={r} value={r}>
              {r === 1 ? 'Normal' : `${r}×`}
            </option>
          ))}
        </select>
      </label>
      <small>
        Listen in the reader and inbox uses Kokoro, a small open voice model that runs on this
        computer. The first Listen downloads it from Hugging Face (about 90 MB, once); after that it
        works offline and no text leaves your computer.
      </small>
      {size !== null && size > 0 && (
        <span className="settings-row">
          <span className="settings-value">Downloaded: {mb(size)}</span>
          <Button onClick={() => void remove()}>Remove download</Button>
        </span>
      )}
    </div>
  )
}
