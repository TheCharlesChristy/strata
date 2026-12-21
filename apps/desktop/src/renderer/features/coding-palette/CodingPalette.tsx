import { useEffect, useState } from 'react'
import type { Claim } from '@strata/core'
import { QuickPick, type PickItem } from '../../lib/QuickPick'
import { createStore, useStore } from '../../lib/store'
import { undo } from '../../lib/history'
import { useManifest } from '../../stores/manifest'
import { useSelection } from '../../stores/selection'
import { toast } from '../../toasts/toasts'
import { applyCoding } from './apply'
import { codingItems } from './items'

/** Papers being coded; null while the palette is closed. */
const target = createStore<readonly string[] | null>(null)
export const openCodingPalette = (paperIds: readonly string[]): void => target.set(paperIds)

/** Ctrl+.: quick-pick over dimension values, research questions and claims for the selected papers. */
export function CodingPalette() {
  const papers = useStore(target)
  const manifest = useManifest()
  const { projectId } = useSelection()
  const [claims, setClaims] = useState<Claim[]>([])
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!papers || !projectId) return
    let stale = false
    void window.strata.claims.list(projectId).then((c) => !stale && setClaims(c))
    return () => void (stale = true)
  }, [papers, projectId])

  const close = () => {
    target.set(null)
    setQuery('')
  }
  const items: PickItem[] =
    papers && manifest && projectId
      ? codingItems(manifest, claims, projectId, query).map((item) => ({
          id: item.id,
          label: item.label,
          detail: item.detail,
          group: item.action.kind === 'newValue' ? 'Create' : undefined,
          run: ({ shift }) =>
            void applyCoding(item.action, papers, projectId, shift ? 'opposes' : 'supports').then(
              (label) => toast(label, { label: 'Undo', run: undo }),
              (err: unknown) => toast(err instanceof Error ? err.message : String(err)),
            ),
        }))
      : []

  const count = papers?.length ?? 0
  return (
    <QuickPick
      open={papers !== null}
      onClose={close}
      label="Code selected papers"
      placeholder={`Code ${count} paper${count === 1 ? '' : 's'}: value, question or claim…`}
      query={query}
      onQuery={setQuery}
      items={items}
      empty="Nothing to code with yet. Add categories and questions in Project."
      hint="Enter apply · Shift+Enter marks a claim as opposed · Esc close"
    />
  )
}
