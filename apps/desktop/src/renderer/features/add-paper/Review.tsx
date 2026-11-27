import { useEffect, useState } from 'react'
import type { ImportProposal, ImportResult, ImportItem } from '@strata/core'
import { Button } from '@strata/ui'
import { mutate } from '../../lib/mutate'
import { toast } from '../../toasts/toasts'
import { enrichInBackground } from './followUp'
import { undo } from '../../lib/history'

type Choice = 'add' | 'merge' | 'skip'

const byline = ({ meta }: ImportItem['ref']) =>
  [
    meta.authors
      .slice(0, 3)
      .map((a) => a.family)
      .join(', ') + (meta.authors.length > 3 ? ' et al.' : ''),
    meta.year,
    meta.venue,
  ]
    .filter(Boolean)
    .join(' · ')

/** Confirms a proposal: duplicates default to merge, everything else to add. Mod+Enter imports. */
export function Review({
  proposal,
  projectId,
  onClose,
}: {
  proposal: ImportProposal & { errors?: string[] }
  projectId: string
  onClose(): void
}) {
  const [choices, setChoices] = useState<Choice[]>(() =>
    proposal.items.map((i) => (i.match ? 'merge' : 'add')),
  )
  const [done, setDone] = useState<number | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [linked, setLinked] = useState<Set<string>>(new Set())
  const chosen = choices.filter((c) => c !== 'skip').length

  const run = async () => {
    if (!chosen || done !== null) return
    setDone(0)
    const off = window.strata.onChange((c) => c.kind === 'paper' && setDone((n) => (n ?? 0) + 1))
    const decisions = proposal.items.flatMap((item, i) =>
      choices[i] === 'skip'
        ? []
        : [{ ref: item.ref, mergeInto: choices[i] === 'merge' ? item.match?.paperId : undefined }],
    )
    try {
      let res: ImportResult | undefined
      await mutate('Import papers', async () => {
        res = await window.strata.importFiles.apply(projectId, decisions)
      })
      setResult(res!)
      void enrichInBackground(res!.ids)
      toast(`Imported ${res!.added} new, merged ${res!.merged}`, { label: 'Undo', run: undo })
    } catch (err) {
      toast(`Import failed: ${err instanceof Error ? err.message : String(err)}`)
      setDone(null)
    } finally {
      off()
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !result) void run()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (result)
    return (
      <div className="addp-body">
        <h3>
          {result.added} added to the inbox{result.merged ? `, ${result.merged} merged` : ''}
        </h3>
        {result.suggestions.length > 0 ? (
          <>
            <p className="addp-hint">
              Suggested research questions. Nothing is linked until you accept.
            </p>
            <ul className="addp-list">
              {result.suggestions.map((s) => {
                const key = s.paperId + s.rqId
                return (
                  <li key={key} className="addp-suggest">
                    <span>
                      <strong>{s.paperId}</strong> → {s.rqCode}
                      <small>{s.reason}</small>
                    </span>
                    <Button
                      disabled={linked.has(key)}
                      onClick={async () => {
                        await mutate('Link paper to research question', () =>
                          window.strata.papers.linkRq(s.paperId, projectId, s.rqId, 'medium'),
                        )
                        setLinked((l) => new Set(l).add(key))
                      }}
                    >
                      {linked.has(key) ? 'Linked' : 'Link'}
                    </Button>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <p className="addp-hint">Open the inbox to triage the new papers.</p>
        )}
        <div className="addp-actions">
          <Button variant="primary" autoFocus onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    )

  return (
    <div className="addp-body">
      <h3>
        {proposal.items.length} reference{proposal.items.length === 1 ? '' : 's'} found
      </h3>
      {proposal.folded > 0 && (
        <p className="addp-hint">{proposal.folded} duplicate(s) inside the file were combined.</p>
      )}
      {proposal.errors?.map((e) => (
        <p key={e} className="addp-warn">
          {e}
        </p>
      ))}
      <ul className="addp-list">
        {proposal.items.map((item, i) => (
          <li key={i} data-skipped={choices[i] === 'skip'}>
            <span className="addp-title">
              {item.ref.meta.title}
              <small>{byline(item.ref) || 'No author or year'}</small>
              {item.match && (
                <small className="addp-dup">
                  {item.match.reason}: {item.match.title}
                </small>
              )}
            </span>
            <select
              aria-label={`Action for ${item.ref.meta.title}`}
              value={choices[i]}
              onChange={(e) =>
                setChoices((c) => c.map((x, j) => (j === i ? (e.target.value as Choice) : x)))
              }
            >
              {item.match && <option value="merge">Merge (prefers published)</option>}
              <option value="add">{item.match ? 'Add as new' : 'Add to inbox'}</option>
              <option value="skip">Skip</option>
            </select>
          </li>
        ))}
      </ul>
      {done !== null && (
        <progress max={chosen} value={Math.min(done, chosen)} aria-label="Importing" />
      )}
      <div className="addp-actions">
        <Button onClick={onClose} disabled={done !== null}>
          Cancel
        </Button>
        <Button variant="primary" disabled={!chosen || done !== null} onClick={() => void run()}>
          {done !== null ? 'Importing…' : `Import ${chosen} (Ctrl+Enter)`}
        </Button>
      </div>
    </div>
  )
}
