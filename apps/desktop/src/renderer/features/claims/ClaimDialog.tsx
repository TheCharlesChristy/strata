import { useEffect, useRef, useState } from 'react'
import { nid } from '@strata/core'
import { Button } from '@strata/ui'
import { mutate } from '../../lib/mutate'
import { createStore, useStore } from '../../lib/store'
import { selectNodes, useSelection } from '../../stores/selection'
import { useManifest } from '../../stores/manifest'
import { toast } from '../../toasts/toasts'

interface DialogState {
  open: boolean
  /** Research question ticked when the dialog opens. */
  rqId?: string
}

const state = createStore<DialogState>({ open: false })
export const openClaimDialog = (rqId?: string): void => state.set({ open: true, rqId })
const close = (): void => state.set({ open: false })

/** "New claim": the statement plus the research questions it answers. Ctrl/Cmd+Enter saves. */
export function ClaimDialog() {
  const { open, rqId } = useStore(state)
  const { projectId } = useSelection()
  const rqs = useManifest()?.researchQuestions.filter((q) => q.projectId === projectId) ?? []
  const dialog = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState('')
  const [linked, setLinked] = useState<string[]>([])

  useEffect(() => {
    if (!open) return dialog.current?.close()
    setText('')
    setLinked(rqId ? [rqId] : [])
    dialog.current?.showModal()
  }, [open, rqId])

  const save = async () => {
    const statement = text.trim()
    if (!statement || !projectId) return
    close()
    try {
      let id = ''
      await mutate('Add claim', async () => {
        id = await window.strata.claims.addClaim(projectId, statement, { rqIds: linked })
      })
      selectNodes([nid.claim(id)])
      toast('Claim added. Link papers to it as evidence.')
    } catch (err) {
      toast(`Could not add the claim: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <dialog
      ref={dialog}
      className="claim-dialog"
      aria-labelledby="claim-dialog-title"
      onClose={close}
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <h2 id="claim-dialog-title">New claim</h2>
        <label>
          Statement
          <textarea
            value={text}
            rows={3}
            autoFocus
            placeholder="What does the literature say?"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault()
                void save()
              }
            }}
          />
        </label>
        {rqs.length > 0 && (
          <fieldset>
            <legend>Answers research question</legend>
            {rqs.map((q) => (
              <label key={q.id} className="claim-rq">
                <input
                  type="checkbox"
                  checked={linked.includes(q.id)}
                  onChange={(e) =>
                    setLinked((l) =>
                      e.target.checked ? [...l, q.id] : l.filter((x) => x !== q.id),
                    )
                  }
                />
                {q.code}: {q.text}
              </label>
            ))}
          </fieldset>
        )}
        <div className="claim-actions">
          <Button type="button" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!text.trim()}>
            Add claim
          </Button>
        </div>
      </form>
    </dialog>
  )
}
