import { useEffect, useState } from 'react'
import type { ImportProposal } from '@strata/core'
import { EmptyState } from '@strata/ui'
import { useStore } from '../../lib/store'
import { useSelection } from '../../stores/selection'
import { toast } from '../../toasts/toasts'
import { Review } from './Review'
import { ACCEPTED, closeAddPaper, dialog, openAddPaper, readFiles, type Tab } from './state'
import { DoiTab, FileTab, ManualTab, type TabProps } from './tabs'

const TABS: [Tab, string][] = [
  ['doi', 'DOI or link'],
  ['file', 'Import file'],
  ['manual', 'Manual'],
]

type Work = Parameters<TabProps['submit']>[0]
type Proposal = ImportProposal & { errors?: string[] }

function Flow({ tab, dropped, projectId }: { tab: Tab; dropped: File[]; projectId: string }) {
  const [current, setCurrent] = useState(tab)
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (work: Work) => {
    setBusy(true)
    setError('')
    try {
      const { refs, files } = await work()
      const api = window.strata.importFiles
      setProposal(
        files ? await api.propose(await readFiles(files)) : await api.proposeRefs(refs ?? []),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (dropped.length) void submit(async () => ({ files: dropped }))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
  }, [])

  if (proposal) return <Review proposal={proposal} projectId={projectId} onClose={closeAddPaper} />
  const Tabs = { doi: DoiTab, file: FileTab, manual: ManualTab }[current]
  return (
    <div className="addp-body">
      <div
        role="tablist"
        className="addp-tabs"
        onKeyDown={(e) => {
          const i = TABS.findIndex(([id]) => id === current)
          const next = { ArrowRight: i + 1, ArrowLeft: i - 1 }[e.key]
          if (next !== undefined) setCurrent(TABS[(next + TABS.length) % TABS.length]![0])
        }}
      >
        {TABS.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={id === current}
            tabIndex={id === current ? 0 : -1}
            onClick={() => setCurrent(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {busy ? (
        <p className="addp-hint" role="status">
          Reading…
        </p>
      ) : (
        <Tabs submit={(w) => void submit(w)} />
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
      if (files.length) openAddPaper('file', files)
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
  const { open, tab, dropped } = useStore(dialog)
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
          <Flow
            key={String(dropped.length) + tab}
            tab={tab}
            dropped={dropped}
            projectId={projectId}
          />
        ) : (
          <EmptyState title="Choose a project first">
            Papers are added to a project&apos;s inbox. Pick or create a project, then add papers.
          </EmptyState>
        )}
      </div>
    </div>
  )
}
