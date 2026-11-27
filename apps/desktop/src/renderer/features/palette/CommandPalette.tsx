import { useState } from 'react'
import { QuickPick, type PickItem } from '../../lib/QuickPick'
import { fuzzyFilter } from '../../lib/fuzzy'
import { createStore, useStore } from '../../lib/store'
import { formatShortcut } from '../../commands/keybindings'
import { useCommandList } from '../../commands/registry'
import { navigate } from '../../shell/router'
import { selectNodes } from '../../stores/selection'
import { useGraph } from '../../stores/graph'

const open = createStore(false)
export const togglePalette = (): void => open.set((o) => !o)

const MAX_NODES = 8

/** Ctrl+K: every registered command with its shortcut, plus jump-to-node once you type. */
export function CommandPalette() {
  const isOpen = useStore(open)
  const commands = useCommandList()
  const { nodes } = useGraph()
  const [query, setQuery] = useState('')

  const close = () => {
    open.set(false)
    setQuery('')
  }
  const items: PickItem[] = fuzzyFilter(
    [...commands].sort((a, b) => a.title.localeCompare(b.title)),
    query,
    (c) => c.title,
  ).map((c) => ({
    id: `cmd-${c.id}`,
    label: c.title,
    kbd: c.shortcut && formatShortcut(c.shortcut),
    group: 'Commands',
    run: () => c.run(),
  }))
  if (query.trim())
    items.push(
      ...fuzzyFilter(
        nodes.filter((n) => !n.ghost),
        query,
        (n) => n.label,
      )
        .slice(0, MAX_NODES)
        .map((n) => ({
          id: `node-${n.id}`,
          label: n.label,
          detail: n.kind,
          group: 'Jump to node',
          run: () => {
            selectNodes([n.id])
            navigate('graph')
          },
        })),
    )

  return (
    <QuickPick
      open={isOpen}
      onClose={close}
      label="Command palette"
      placeholder="Type a command or the name of a node…"
      query={query}
      onQuery={setQuery}
      items={items}
      empty="No matching command or node"
      hint="Enter run · Esc close"
    />
  )
}
