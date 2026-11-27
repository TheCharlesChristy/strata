import { useRef, useState } from 'react'

export interface PickerItem {
  key: string
  label: string
  /** Small text after the label (e.g. the dimension name). */
  hint?: string
  run(): void
}

/** Filterable list: type to filter, ArrowUp/Down to move, Enter to choose. */
export function Picker({ items, placeholder }: { items: PickerItem[]; placeholder: string }) {
  const [query, setQuery] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const q = query.trim().toLowerCase()
  const shown = items.filter((i) => `${i.label} ${i.hint ?? ''}`.toLowerCase().includes(q))

  const move = (e: React.KeyboardEvent, from: number, by: number) => {
    const buttons = list.current?.querySelectorAll('button') ?? []
    const next = buttons[from + by]
    if (!next) return
    e.preventDefault()
    next.focus()
  }

  return (
    <div className="picker">
      <input
        autoFocus
        value={query}
        placeholder={placeholder}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') shown[0]?.run()
          else if (e.key === 'ArrowDown') move(e, -1, 1)
        }}
      />
      <div className="picker-list" ref={list}>
        {shown.length === 0 && <p className="picker-empty">Nothing matches.</p>}
        {shown.map((item, i) => (
          <button
            key={item.key}
            onClick={item.run}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') move(e, i, 1)
              else if (e.key === 'ArrowUp') {
                if (i === 0) {
                  e.preventDefault()
                  ;(list.current?.previousElementSibling as HTMLElement | null)?.focus()
                } else move(e, i, -1)
              }
            }}
          >
            {item.label}
            {item.hint && <small>{item.hint}</small>}
          </button>
        ))}
      </div>
    </div>
  )
}
