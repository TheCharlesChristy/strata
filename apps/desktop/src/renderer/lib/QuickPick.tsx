import { useEffect, useRef, useState } from 'react'
import './quickpick.css'

export interface PickItem {
  id: string
  label: string
  /** Muted second line text, e.g. the kind or the reason. */
  detail?: string
  /** Right-aligned keyboard hint. */
  kbd?: string
  /** Consecutive items with the same group are listed under one heading. */
  group?: string
  run(mods: { shift: boolean }): void
}

interface Props {
  open: boolean
  onClose(): void
  label: string
  placeholder: string
  query: string
  onQuery(query: string): void
  items: readonly PickItem[]
  empty: string
  /** Keyboard hints shown under the list. */
  hint?: string
}

/** Modal type-to-filter list: the caller filters and orders `items`; Enter runs, Esc closes. */
export function QuickPick({
  open,
  onClose,
  label,
  placeholder,
  query,
  onQuery,
  items,
  empty,
  hint,
}: Props) {
  const [index, setIndex] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)

  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])
  useEffect(() => setIndex(0), [query, open])
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [index])

  if (!open) return null
  const choose = (i: number, shift: boolean) => {
    onClose()
    items[i]?.run({ shift })
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
    } else if (e.key === 'Enter') choose(index, e.shiftKey)
    else if (e.key === 'ArrowDown') setIndex((i) => Math.min(i + 1, items.length - 1))
    else if (e.key === 'ArrowUp') setIndex((i) => Math.max(i - 1, 0))
    else return
    e.preventDefault()
  }

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <div
        className="palette"
        role="dialog"
        aria-label={label}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <input
          ref={input}
          value={query}
          placeholder={placeholder}
          aria-label={label}
          aria-controls="quickpick-list"
          aria-activedescendant={items[index] && `qp-${items[index].id}`}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <ul id="quickpick-list" role="listbox" ref={list}>
          {items.map((c, i) => (
            <li key={c.id} role="presentation">
              {c.group !== items[i - 1]?.group && <div className="palette-group">{c.group}</div>}
              <div
                id={`qp-${c.id}`}
                role="option"
                aria-selected={i === index}
                onMouseEnter={() => setIndex(i)}
                onClick={(e) => choose(i, e.shiftKey)}
              >
                <span>
                  {c.label}
                  {c.detail && <small>{c.detail}</small>}
                </span>
                {c.kbd && <kbd>{c.kbd}</kbd>}
              </div>
            </li>
          ))}
          {items.length === 0 && <li className="palette-none">{empty}</li>}
        </ul>
        {hint && <footer className="palette-hint">{hint}</footer>}
      </div>
    </div>
  )
}
