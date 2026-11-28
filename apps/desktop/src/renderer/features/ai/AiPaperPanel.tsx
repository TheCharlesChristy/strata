import { useEffect, useState } from 'react'
import { suggestionKey, type AiSuggestion, type Paper } from '@strata/core'
import { Button } from '@strata/ui'
import { AI_MODELS, type AiStatus } from '@shared/api/ai'
import type { SlotProps } from '../../registries/slots'
import { navigate } from '../../shell/router'
import { edit } from '../../lib/edit'
import { useRevision } from '../../lib/vault'
import { useManifest } from '../../stores/manifest'
import { toast } from '../../toasts/toasts'

const modelName = (id: string) => AI_MODELS.find((m) => m.id === id)?.label ?? id

/**
 * AI in the paper panel: a summary kept apart from the user's notes, and suggested dimension values
 * that each wait for Accept. Both can come from Strata's own Claude calls (API key) or from Claude
 * Desktop / Claude Code through the Strata connector, so the section shows whenever there is AI
 * content, and the buttons only when Strata's own Claude calls are set up.
 */
export function AiPaperPanel({ paperId, projectId }: SlotProps['paper.panel']) {
  const revision = useRevision()
  const dimensions = useManifest()?.dimensions ?? []
  const [status, setStatus] = useState<AiStatus | null>(null)
  const [paper, setPaper] = useState<Paper | null>(null)
  const [working, setWorking] = useState<'summary' | 'values' | null>(null)

  useEffect(() => void window.strata.ai.status().then(setStatus), [])
  useEffect(() => void window.strata.papers.get(paperId).then(setPaper), [paperId, revision])

  const summary = paper?.aiSummary
  const pending = (paper?.aiSuggestions ?? []).filter((s) => s.projectId === projectId)
  const canCall = Boolean(status?.enabled && status.hasKey)
  if (!status || (!status.enabled && !summary && !pending.length)) return null

  const run = async (kind: 'summary' | 'values') => {
    setWorking(kind)
    const r = await (
      kind === 'summary'
        ? window.strata.ai.summarise(paperId)
        : window.strata.ai.suggestValues(paperId, projectId!)
    ).catch((e: Error) => ({ ok: false as const, message: e.message }))
    setWorking(null)
    if (!r.ok) toast(r.message)
    else if (kind === 'values' && r.value === 0)
      toast('Claude found nothing it could support with a quote')
  }
  const accept = async (s: AiSuggestion) => {
    const name = dimensions.find((d) => d.id === s.dimensionId)?.name ?? 'value'
    // Drop the suggestion first, so undoing the value does not bring the suggestion back.
    await edit(`Set ${name} to ${s.label}`, async () => {
      await window.strata.ai.dismissSuggestion(paperId, suggestionKey(s))
      await window.strata.papers.setValue(paperId, s.projectId, s.dimensionId, {
        value: s.value,
        quote: s.quote,
        ...(s.page ? { page: s.page } : {}),
        source: 'ai',
      })
    })
  }
  const dismiss = (s: AiSuggestion) =>
    void window.strata.ai.dismissSuggestion(paperId, suggestionKey(s))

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
        canCall && <p className="ai-hint">No summary yet. It is kept separate from your notes.</p>
      )}

      {canCall && (
        <div className="ai-actions">
          <Button disabled={working !== null} onClick={() => void run('summary')}>
            {working === 'summary' ? 'Summarising…' : summary ? 'Regenerate summary' : 'Summarise'}
          </Button>
          <Button disabled={working !== null || !projectId} onClick={() => void run('values')}>
            {working === 'values' ? 'Reading the paper…' : 'Suggest values'}
          </Button>
        </div>
      )}
      {status.enabled && !status.hasKey && (
        <p className="ai-hint">
          Add your Anthropic API key in{' '}
          <button onClick={() => navigate('settings')}>Settings</button> to summarise from here, or
          use the Strata connector in Claude Desktop or Claude Code.
        </p>
      )}

      {pending.length > 0 && (
        <ul className="ai-suggestions" aria-label="Suggested values">
          {pending.map((s) => (
            <li key={suggestionKey(s)}>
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
              <small>
                {s.reason} · {modelName(s.model)}
              </small>
            </li>
          ))}
        </ul>
      )}
      {canCall && (
        <p className="ai-hint">
          Sends this paper (title, abstract and PDF) to Anthropic using {modelName(status.model)}.
        </p>
      )}
    </section>
  )
}
