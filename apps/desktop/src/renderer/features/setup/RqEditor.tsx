import { useState } from 'react'
import type { VaultManifest } from '@strata/core'
import { Icon } from '@strata/ui'
import { Menu } from '../../lib/Menu'
import { apply, confirmClear } from './apply'
import { Field } from './Field'
import { addRq, deleteRq, moveRq, rqsOf, updateRq } from './model'

/** Research questions of a project: edit in place, Enter below to add one. */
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
      <h2 id="rq-h">Research questions</h2>
      <p className="block-hint">
        The questions your review answers. Link papers to them to see how well each is covered.
      </p>
      <ul className="rows">
        {rqs.map((rq, i) => (
          <li key={rq.id} className="rq-row">
            <Field
              className="rq-code"
              label={`Code of ${rq.code}`}
              value={rq.code}
              onCommit={(code) => void apply(updateRq(manifest, rq.id, { code }))}
            />
            <Field
              className="grow"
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
            <Menu
              label={<Icon name="more" />}
              chevron={false}
              title={`More for ${rq.code}`}
              align="end"
            >
              {(close) => (
                <>
                  <div className="menu-group">
                    <span>Type</span>
                    <select
                      aria-label={`Kind of ${rq.code}`}
                      value={rq.kind}
                      onChange={(e) =>
                        void apply(
                          updateRq(manifest, rq.id, { kind: e.target.value as typeof rq.kind }),
                        )
                      }
                    >
                      <option value="question">Question</option>
                      <option value="objective">Objective</option>
                    </select>
                  </div>
                  <button
                    className="menu-item"
                    disabled={i === 0}
                    onClick={() => (void apply(moveRq(manifest, rq.id, -1)), close())}
                  >
                    Move up
                  </button>
                  <button
                    className="menu-item"
                    disabled={i === rqs.length - 1}
                    onClick={() => (void apply(moveRq(manifest, rq.id, 1)), close())}
                  >
                    Move down
                  </button>
                  <hr />
                  <button
                    className="menu-item danger"
                    onClick={async () => {
                      close()
                      if (
                        await confirmClear(projectId, rq.code, (d) =>
                          d.rqs.some((l) => l.rq === rq.id),
                        )
                      )
                        await apply(deleteRq(manifest, rq.id), `Deleted ${rq.code}`)
                    }}
                  >
                    Delete
                  </button>
                </>
              )}
            </Menu>
          </li>
        ))}
      </ul>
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
