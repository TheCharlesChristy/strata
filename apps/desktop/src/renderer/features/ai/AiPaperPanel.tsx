import { useEffect, useState } from 'react'
import type { Paper } from '@strata/core'
import { Button } from '@strata/ui'
import { AI_MODELS, type AiStatus, type ValueSuggestion } from '@shared/api/ai'
import type { SlotProps } from '../../registries/slots'
import { navigate } from '../../shell/router'
import { edit } from '../../lib/edit'
import { useRevision } from '../../lib/vault'
import { useManifest } from '../../stores/manifest'
import { toast } from '../../toasts/toasts'

const modelName = (id: string) => AI_MODELS.find((m) => m.id === id)?.label ?? id

/**
 * Claude in the paper panel: a summary kept apart from the user's notes, and suggested dimension
 * values that each wait for Accept. Hidden entirely while AI is off.
 */
export function AiPaperPanel({ paperId, projectId }: SlotProps['paper.panel']) {
  const revision = useRevision()
  const dimensions = useManifest()?.dimensions ?? []
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [paper, setPaper] = useState<Paper | null>(null)
  const [working, setWorking] = useState<'summary' | 'values' | null>(null)
  const [suggestions, setSuggestions] = useState<ValueSuggestion[] | null>(null)

  useEffect(() => void window.strata.ai.status().then(setStatus), [])
  useEffect(() => void window.strata.papers.get(paperId).then(setPaper), [paperId, revision])
  useEffect(() => setSuggestions(null), [paperId])

  if (!status?.enabled) return null
  if (!status.hasKey)
    return (
      <section className="gp-section ai-panel">
        <h3>Claude</h3>
        <p className="ai-hint">
          Add your Anthropic API key in{' '}
          <button onClick={() => navigate('settings')}>Settings</button> to summarise papers and get
          suggested values.
        </p>
      </section>
    )

  const summarise = async () => {
    setWorking('summary')
    const r = await window.strata.ai
      .summarise(paperId)
      .catch((e: Error) => ({ ok: false as const, message: e.message }))
    setWorking(null)
    if (!r.ok) toast(r.message)
  }
  const suggest = async () => {
    if (!projectId) return
    setWorking('values')
    const r = await window.strata.ai
      .suggestValues(paperId, projectId)
      .catch((e: Error) => ({ ok: false as const, message: e.message }))
    setWorking(null)
    if (!r.ok) return toast(r.message)
    setSuggestions(r.value)
    if (!r.value.length) toast('Claude found nothing it could support with a quote')
  }
  const accept = async (s: ValueSuggestion) => {
    if (!projectId) return
    const name = dimensions.find((d) => d.id === s.dimensionId)?.name ?? 'value'
    await edit(`Set ${name} to ${s.label}`, () =>
      window.strata.papers.setValue(paperId, projectId, s.dimensionId, {
        value: s.value,
        quote: s.quote,
        ...(s.page ? { page: s.page } : {}),
        source: 'ai',
      }),
    )
    setSuggestions((list) => list?.filter((x) => x !== s) ?? null)
  }
  const dismiss = (s: ValueSuggestion) =>
    setSuggestions((list) => list?.filter((x) => x !== s) ?? null)

  const summary = paper?.aiSummary
  return (
    <section className="gp-section ai-panel" aria-busy={working !== null}>
      <h3>
        Claude <span className="ai-badge">AI</span>
      </h3>

      {summary ? (
        <div className="ai-summary">
          <p>{summary.text}</p>
          <small>
            {modelName(summary.model)} · {new Date(summary.createdAt).toLocaleDateString()} · kept
            separate from your notes
          </small>
        </div>
      ) : (
        <p className="ai-hint">No summary yet. It is kept separate from your notes.</p>
      )}
      <div className="ai-actions">
        <Button disabled={working !== null} onClick={() => void summarise()}>
          {working === 'summary' ? 'Summarising…' : summary ? 'Regenerate summary' : 'Summarise'}
        </Button>
        <Button disabled={working !== null || !projectId} onClick={() => void suggest()}>
          {working === 'values' ? 'Reading the paper…' : 'Suggest values'}
        </Button>
      </div>

      {suggestions && suggestions.length > 0 && (
        <ul className="ai-suggestions" aria-label="Suggested values">
          {suggestions.map((s) => (
            <li key={`${s.dimensionId}:${String(s.value)}`}>
              <div className="ai-suggestion-head">
                <span>
                  {dimensions.find((d) => d.id === s.dimensionId)?.name}: <b>{s.label}</b>
                </span>
                <span className="ai-actions">
                  <Button variant="primary" onClick={() => void accept(s)}>
                    Accept
                  </Button>
                  <Button onClick={() => dismiss(s)}>Dismiss</Button>
                </span>
              </div>
              <blockquote>
                “{s.quote}”{s.page ? ` (p. ${s.page})` : ''}
              </blockquote>
              <small>{s.reason}</small>
            </li>
          ))}
        </ul>
      )}
      <p className="ai-hint">
        Sends this paper (title, abstract and PDF) to Anthropic using {modelName(status.model)}.
      </p>
    </section>
  )
}
