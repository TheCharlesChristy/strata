import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '@strata/ui'

interface Props {
  /** What the button shows. */
  label: ReactNode
  /** Accessible name when the label alone is not enough. */
  title?: string
  /** Side of the button the panel lines up with. */
  align?: 'start' | 'end'
  /** Show a chevron after the label. */
  chevron?: boolean
  className?: string
  children(close: () => void): ReactNode
}

/** A button that opens a small panel; closes on Escape, an outside click, or when `close` is called. */
export function Menu({
  label,
  title,
  align = 'start',
  chevron = true,
  className,
  children,
}: Props) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && (e.stopPropagation(), setOpen(false))
    document.addEventListener('mousedown', away)
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('mousedown', away)
      document.removeEventListener('keydown', key, true)
    }
  }, [open])

  return (
    <div className={`menu ${className ?? ''}`.trim()} ref={root}>
      <button
        className="menu-btn"
        aria-haspopup="true"
        aria-expanded={open}
        title={title}
        onClick={() => setOpen((o) => !o)}
      >
        {label}
        {chevron && <Icon name="chevron" size={14} />}
      </button>
      {open && (
        <div className="menu-panel" data-align={align}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}
