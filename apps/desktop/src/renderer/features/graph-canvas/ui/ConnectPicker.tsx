import { useState } from 'react'
import type { GraphNode } from '@strata/core'
import { fuzzyFilter } from '../../../lib/fuzzy'
import { QuickPick, type PickItem } from '../../../lib/QuickPick'
import { createStore, useStore } from '../../../lib/store'
import { useGraph } from '../../../stores/graph'
import { useSelection } from '../../../stores/selection'
import { connectionFor, linkedTo } from '../model/connect'
import { KIND_LABEL } from '../model/visual'
import { applyConnection } from './connect'

/** Paper being connected; null while the picker is closed. */
const source = createStore<GraphNode | null>(null)
export const openConnectPicker = (paper: GraphNode): void => source.set(paper)

/** Keyboard path for drag-to-connect: pick a question, value or claim for the paper. */
export function ConnectPicker() {
  const paper = useStore(source)
  const { nodes, edges } = useGraph()
  const { projectId } = useSelection()
  const [query, setQuery] = useState('')
  const close = () => (source.set(null), setQuery(''))

  const linked = paper ? linkedTo(paper.id, edges) : new Set<string>()
  const targets = paper ? nodes.filter((n) => connectionFor(paper, n)) : []
  const items: PickItem[] =
    paper && projectId
      ? fuzzyFilter(targets, query, (n) => n.label).map((n) => ({
          id: n.id,
          label: n.label,
          detail: `${KIND_LABEL[n.kind]}${linked.has(n.id) ? ' · already linked' : ''}`,
          run: ({ shift }) =>
            void applyConnection(
              connectionFor(paper, n)!,
              projectId,
              { paper: paper.label, target: n.label },
              shift ? 'opposes' : 'supports',
            ),
        }))
      : []

  return (
    <QuickPick
      open={paper !== null}
      onClose={close}
      label="Connect paper"
      placeholder={`Connect “${paper?.label ?? ''}” to…`}
      query={query}
      onQuery={setQuery}
      items={items}
      empty="No questions, values or claims to connect to yet."
      hint="Enter connect · Shift+Enter marks a claim as opposed · Esc close"
    />
  )
}
