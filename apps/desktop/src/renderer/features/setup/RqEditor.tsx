import { useState } from 'react'
import type { VaultManifest } from '@strata/core'
import { apply, confirmClear } from './apply'
import { Field } from './Field'
import { addRq, deleteRq, rqsOf, updateRq } from './model'

/** The questions behind the project: type one and press Enter; edit or remove in place. */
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
    <section aria-labelledby="rq-h" className="block">
      <h2 id="rq-h">Questions</h2>
      <p className="block-hint">
        What this project sets out to answer. Link papers to see the gaps.
      </p>
      {rqs.length > 0 && (
        <ul className="rows">
          {rqs.map((rq) => (
            <li key={rq.id} className="rq-row">
              <span className="rq-code">{rq.code}</span>
              <Field
                className="grow"
                label={`Text of ${rq.code}`}
                value={rq.text}
                onCommit={(text) => void apply(updateRq(manifest, rq.id, { text }))}
              />
              <button
                className="x-btn"
                aria-label={`Delete ${rq.code}`}
                title="Delete"
                onClick={async () => {
                  if (
                    await confirmClear(projectId, rq.code, (d) => d.rqs.some((l) => l.rq === rq.id))
                  )
                    await apply(deleteRq(manifest, rq.id), `Deleted ${rq.code}`)
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <input
          aria-label="New research question"
          placeholder={
            rqs.length
              ? 'Add another question'
              : 'e.g. How do LLM assistants affect defect detection?'
          }
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button className="btn" type="submit" disabled={!draft.trim()}>
          Add
        </button>
      </form>
    </section>
  )
}
