import { useState } from 'react'
import type { VaultManifest } from '@strata/core'
import { Button } from '@strata/ui'
import { apply, confirmClear } from './apply'
import { Field } from './Field'
import { addRq, deleteRq, moveRq, rqsOf, updateRq } from './model'

/** Research questions of a project: edit in place, Alt+Up/Down to reorder, Enter in the last row to add. */
export function RqEditor({ manifest, projectId }: { manifest: VaultManifest; projectId: string }) {
  const rqs = rqsOf(manifest, projectId)
  const [draft, setDraft] = useState('')
  const add = () => {
    const text = draft.trim()
    if (!text) return
    setDraft('')
    void apply(addRq(manifest, projectId, text))
  }

  return (
    <section aria-labelledby="rq-h" className="setup-section">
      <h2 id="rq-h">Research questions</h2>
      {rqs.length === 0 && (
        <p className="setup-hint">
          Papers you link to a question show how well it is covered. Add the question that started
          this review.
        </p>
      )}
      {rqs.length > 0 && (
        <div className="setup-row setup-cols" aria-hidden="true">
          <span className="setup-code">Code</span>
          <span className="setup-grow">Question or objective</span>
          <span className="setup-col-kind">Type</span>
          <span className="setup-col-actions">Order and delete</span>
        </div>
      )}
      <ul className="setup-rows">
        {rqs.map((rq, i) => (
          <li key={rq.id} className="setup-row">
            <Field
              className="setup-code"
              label={`Code of ${rq.code}`}
              value={rq.code}
              onCommit={(code) => void apply(updateRq(manifest, rq.id, { code }))}
            />
            <Field
              className="setup-grow"
              label={`Text of ${rq.code}`}
              value={rq.text}
              onCommit={(text) => void apply(updateRq(manifest, rq.id, { text }))}
              onKeyDown={(e) => {
                if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                  e.preventDefault()
                  void apply(moveRq(manifest, rq.id, e.key === 'ArrowUp' ? -1 : 1))
                }
              }}
            />
            <select
              className="setup-col-kind"
              aria-label={`Kind of ${rq.code}`}
              value={rq.kind}
              onChange={(e) =>
                void apply(updateRq(manifest, rq.id, { kind: e.target.value as typeof rq.kind }))
              }
            >
              <option value="question">Question</option>
              <option value="objective">Objective</option>
            </select>
            <Button
              aria-label={`Move ${rq.code} up`}
              disabled={i === 0}
              onClick={() => void apply(moveRq(manifest, rq.id, -1))}
            >
              ↑
            </Button>
            <Button
              aria-label={`Move ${rq.code} down`}
              disabled={i === rqs.length - 1}
              onClick={() => void apply(moveRq(manifest, rq.id, 1))}
            >
              ↓
            </Button>
            <Button
              aria-label={`Delete ${rq.code}`}
              onClick={async () => {
                if (
                  await confirmClear(projectId, rq.code, (d) => d.rqs.some((l) => l.rq === rq.id))
                )
                  await apply(deleteRq(manifest, rq.id), `Deleted ${rq.code}`)
              }}
            >
              Delete
            </Button>
          </li>
        ))}
      </ul>
      <form
        className="setup-row setup-add"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <label className="field setup-grow">
          <span className="field-label">New research question</span>
          <input
            placeholder="e.g. How do LLM assistants affect defect detection?"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <Button type="submit" disabled={!draft.trim()}>
          Add question
        </Button>
      </form>
    </section>
  )
}
