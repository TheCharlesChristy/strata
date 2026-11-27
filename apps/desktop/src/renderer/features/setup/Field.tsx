import type { KeyboardEvent } from 'react'

interface Props {
  value: string
  /** Called on blur or Enter when the text changed (and is not empty, unless `optional`). */
  onCommit(value: string): void
  label: string
  placeholder?: string
  multiline?: boolean
  optional?: boolean
  className?: string
  onKeyDown?(e: KeyboardEvent<HTMLElement>): void
}

/**
 * Text field that saves when you leave it, so a typed name is one undo step, not one per key.
 * Escape restores the saved text; `key={value}` refreshes it after undo or an external edit.
 */
export function Field({ value, onCommit, label, multiline, optional, onKeyDown, ...rest }: Props) {
  const commit = (el: HTMLInputElement | HTMLTextAreaElement) => {
    const text = el.value.trim()
    if (text === value) return
    if (text || optional) onCommit(text)
    else el.value = value
  }
  const handle = (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    onKeyDown?.(e)
    if (e.key === 'Escape') {
      e.currentTarget.value = value
      e.currentTarget.blur()
    } else if (e.key === 'Enter' && !(multiline && !e.ctrlKey && !e.metaKey)) e.currentTarget.blur()
  }
  const props = {
    defaultValue: value,
    'aria-label': label,
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => commit(e.target),
    onKeyDown: handle,
    ...rest,
  }
  return multiline ? <textarea key={value} rows={2} {...props} /> : <input key={value} {...props} />
}
