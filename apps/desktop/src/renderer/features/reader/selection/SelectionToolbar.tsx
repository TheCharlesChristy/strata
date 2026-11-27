import { useEffect, useRef, useState } from 'react'
import type { Claim, EvidenceType } from '@strata/core'
import { useManifest } from '../../../stores/manifest'
import { useSelection } from '../../../stores/selection'
import { toast } from '../../../toasts/toasts'
import * as act from './actions'
import { Picker, type PickerItem } from './Picker'
import type { PdfSelection } from './readSelection'

type Mode = 'bar' | 'note' | 'evidence' | 'rq' | 'claim'

const BUTTONS: { mode: Exclude<Mode, 'bar'>; label: string; key: string }[] = [
  { mode: 'note', label: 'Note', key: 'N' },
  { mode: 'evidence', label: 'Evidence for…', key: 'E' },
  { mode: 'rq', label: 'Link to RQ', key: 'R' },
  { mode: 'claim', label: 'New claim', key: 'C' },
]
const TYPES: EvidenceType[] = ['supports', 'opposes', 'qualifies']
const isEditable = (t: EventTarget | null) => t instanceof HTMLElement && t.tagName === 'INPUT'

/** Floating actions for the text selected in the PDF; each saves a highlight with its meaning. */
export function SelectionToolbar({
  paperId,
  selection,
  onClose,
}: {
  paperId: string
  selection: PdfSelection
  onClose(): void
}) {
  const manifest = useManifest()
  const { projectId } = useSelection()
  const [mode, setMode] = useState<Mode>('bar')
  const [claims, setClaims] = useState<Claim[]>([])
  const root = useRef<HTMLDivElement>(null)
  const needsProject = !projectId

  useEffect(() => {
    if (mode === 'evidence' && projectId)
      void window.strata.claims
        .list(projectId)
        .then((all) => setClaims(all.filter((c) => !c.archived)))
  }, [mode, projectId])

  // Keys are taken in the capture phase so Esc here never also leaves the reader.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        if (mode === 'bar') onClose()
        else setMode('bar')
        return
      }
      const hit = BUTTONS.find((b) => b.key.toLowerCase() === e.key.toLowerCase())
      if (mode !== 'bar' || !hit || e.ctrlKey || e.metaKey || e.altKey || isEditable(e.target))
        return
      if (needsProject && hit.mode !== 'note') return
      e.preventDefault()
      setMode(hit.mode)
    }
    const onSelection = () => {
      if (window.getSelection()?.isCollapsed && !root.current?.contains(document.activeElement))
        onClose()
    }
    window.addEventListener('keydown', onKey, true)
    document.addEventListener('selectionchange', onSelection)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.removeEventListener('selectionchange', onSelection)
    }
  }, [mode, needsProject, onClose])

  const target: act.Target = { paperId, projectId: projectId ?? '', selection }
  const done = (p: Promise<void>) =>
    void p.then(
      () => {
        window.getSelection()?.removeAllRanges()
        onClose()
      },
      (err: unknown) => toast(err instanceof Error ? err.message : String(err)),
    )

  const items = (): PickerItem[] => {
    if (!manifest) return []
    if (mode === 'rq')
      return manifest.researchQuestions
        .filter((r) => r.projectId === projectId)
        .map((rq) => ({
          key: rq.id,
          label: `${rq.code} ${rq.text}`,
          run: () => done(act.saveRqLink(target, rq)),
        }))
    const values = manifest.dimensions
      .filter((d) => d.projectId === projectId)
      .flatMap((dimension) =>
        dimension.options.map((option) => ({
          key: `${dimension.id}:${option.id}`,
          label: option.label,
          hint: dimension.name,
          run: () => done(act.saveDimensionValue(target, dimension, option)),
        })),
      )
    const forClaims = claims.flatMap((c) =>
      TYPES.map((type) => ({
        key: `${c.id}:${type}`,
        label: c.text,
        hint: type,
        run: () => done(act.saveClaimEvidence(target, c.id, type)),
      })),
    )
    return [...values, ...forClaims]
  }

  const input = (
    initial: string,
    placeholder: string,
    save: (text: string) => Promise<void>,
    required: boolean,
  ) => (
    <input
      autoFocus
      defaultValue={initial}
      placeholder={placeholder}
      onKeyDown={(e) => {
        const text = e.currentTarget.value.trim()
        if (e.key === 'Enter' && (text || !required)) done(save(text))
      }}
    />
  )

  return (
    <div
      className="sel-toolbar"
      ref={root}
      role="toolbar"
      aria-label="Selection actions"
      style={{
        left: Math.max(8, Math.min(selection.anchor.x - 120, window.innerWidth - 400)),
        top: Math.min(selection.anchor.y + 8, window.innerHeight - 340),
      }}
      onMouseDown={(e) => !isEditable(e.target) && e.preventDefault()}
    >
      {mode === 'bar' && (
        <div className="sel-bar">
          {BUTTONS.map((b) => (
            <button
              key={b.mode}
              disabled={needsProject && b.mode !== 'note'}
              title={needsProject && b.mode !== 'note' ? 'Choose a project first' : undefined}
              onClick={() => setMode(b.mode)}
            >
              {b.label} <kbd>{b.key}</kbd>
            </button>
          ))}
        </div>
      )}
      {mode === 'note' &&
        input('', 'Comment (optional), Enter to save', (t) => act.saveNote(target, t), false)}
      {mode === 'claim' &&
        input(
          selection.text.slice(0, 300),
          'Claim text, Enter to create',
          (t) => act.saveNewClaim(target, t),
          true,
        )}
      {(mode === 'evidence' || mode === 'rq') && (
        <Picker
          items={items()}
          placeholder={mode === 'rq' ? 'Research question…' : 'Dimension value or claim…'}
        />
      )}
      {mode !== 'bar' && <p className="sel-hint">Esc goes back</p>}
    </div>
  )
}
