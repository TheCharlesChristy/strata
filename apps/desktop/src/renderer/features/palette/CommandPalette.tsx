import { useEffect, useRef, useState } from 'react'
import { createStore, useStore } from '../../lib/store'
import { formatShortcut } from '../../commands/keybindings'
import { useCommandList } from '../../commands/registry'

const open = createStore(false)
export const togglePalette = (): void => open.set((o) => !o)

export function CommandPalette() {
  const isOpen = useStore(open)
  const commands = useCommandList()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setIndex(0)
      input.current?.focus()
    }
  }, [isOpen])

  if (!isOpen) return null
  const q = query.trim().toLowerCase()
  const items = commands.filter((c) => c.title.toLowerCase().includes(q))
  const choose = (i: number) => {
    const cmd = items[i]
    open.set(false)
    cmd?.run()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') open.set(false)
    else if (e.key === 'Enter') choose(index)
    else if (e.key === 'ArrowDown') setIndex((i) => Math.min(i + 1, items.length - 1))
    else if (e.key === 'ArrowUp') setIndex((i) => Math.max(i - 1, 0))
    else return
    e.preventDefault()
  }

  return (
    <div className="palette-backdrop" onMouseDown={() => open.set(false)}>
      <div
        className="palette"
        role="dialog"
        aria-label="Command palette"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <input
          ref={input}
          value={query}
          placeholder="Type a command…"
          aria-label="Search commands"
          onChange={(e) => {
            setQuery(e.target.value)
            setIndex(0)
          }}
          onKeyDown={onKeyDown}
        />
        <ul role="listbox">
          {items.map((c, i) => (
            <li
              key={c.id}
              role="option"
              aria-selected={i === index}
              onMouseEnter={() => setIndex(i)}
              onClick={() => choose(i)}
            >
              <span>{c.title}</span>
              {c.shortcut && <kbd>{formatShortcut(c.shortcut)}</kbd>}
            </li>
          ))}
          {items.length === 0 && <li className="palette-none">No matching command</li>}
        </ul>
      </div>
    </div>
  )
}
