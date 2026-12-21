import { useEffect, useState } from 'react'
import type { ImportResult } from '@strata/core'
import { Button, EmptyState } from '@strata/ui'
import { navigate } from '../../shell/router'
import { useStore } from '../../lib/store'
import { useSelection } from '../../stores/selection'
import { toast } from '../../toasts/toasts'
import { mutate } from '../../lib/mutate'
import { undo } from '../../lib/history'
import { enrichInBackground } from './followUp'
import { ACCEPTED, closeAddPaper, dialog, openAddPaper, readFiles } from './state'
import { QuickAdd, type TabProps } from './tabs'

type Work = Parameters<TabProps['submit']>[0]

/** Reads what was given, adds every paper (duplicates merge into the copy you have) and closes. */
function Flow({ dropped, projectId }: { dropped: File[]; projectId: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (work: Work) => {
    setBusy(true)
    setError('')
    try {
      const { refs, files } = await work()
      const api = window.strata.importFiles
      const proposal = files
        ? await api.propose(await readFiles(files))
        : await api.proposeRefs(refs ?? [])
      const problems = (proposal as { errors?: string[] }).errors ?? []
      if (!proposal.items.length) throw new Error(problems[0] ?? 'No papers found there.')
      const decisions = proposal.items.map((item) => ({
        ref: item.ref,
        mergeInto: item.match?.paperId,
      }))
      let res: ImportResult | undefined
      await mutate('Import papers', async () => {
        res = await api.apply(projectId, decisions)
      })
      closeAddPaper()
      void enrichInBackground(res!.ids)
      const n = res!.added
      toast(
        `Added ${n} paper${n === 1 ? '' : 's'}${res!.merged ? `, ${res!.merged} already here` : ''}`,
        { label: 'Undo', run: undo },
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
      setBusy(false)
    }
  }

  useEffect(() => {
    if (dropped.length) void submit(async () => ({ files: dropped }))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, [])

  return (
    <div className="addp-body">
      <h3>Add papers</h3>
      {busy ? (
        <p className="addp-hint" role="status">
          Adding…
        </p>
      ) : (
        <QuickAdd submit={(w) => void submit(w)} />
      )}
      {error && (
        <p className="addp-warn" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

/** Accepts .pdf/.bib/.ris/.json files dropped anywhere in the window. */
function useDropTarget() {
  useEffect(() => {
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files')
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault()
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      const files = [...(e.dataTransfer?.files ?? [])].filter((f) => ACCEPTED.test(f.name))
      if (files.length) openAddPaper(files)
      else toast('Drop a PDF, BibTeX, RIS or CSL-JSON file')
    }
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
    }
  }, [])
}

export function AddPaperDialog() {
  const { open, dropped } = useStore(dialog)
  const { projectId } = useSelection()
  useDropTarget()
  if (!open) return null
  return (
    <div className="addp-backdrop" onMouseDown={closeAddPaper}>
      <div
        className="addp"
        role="dialog"
        aria-modal="true"
        aria-label="Add paper"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), closeAddPaper())}
      >
        {projectId ? (
          <Flow key={dropped.length} dropped={dropped} projectId={projectId} />
        ) : (
          <EmptyState
            title="Start a project first"
            action={
              <Button variant="primary" onClick={() => (closeAddPaper(), navigate('papers'))}>
                Start a project
              </Button>
            }
          >
            Papers are added to a project. Name one to get going.
          </EmptyState>
        )}
      </div>
    </div>
  )
}
