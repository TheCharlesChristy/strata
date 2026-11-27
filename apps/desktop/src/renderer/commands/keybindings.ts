import { useEffect } from 'react'
import { getCommands } from './registry'

const isMac = navigator.platform.startsWith('Mac')

export const formatShortcut = (s: string): string =>
  s.replace('Mod', isMac ? '⌘' : 'Ctrl').replaceAll('+', isMac ? '' : '+')

function matches(e: KeyboardEvent, shortcut: string): boolean {
  const parts = shortcut.toLowerCase().split('+')
  const key = parts.pop()
  const want = (m: string) => parts.includes(m)
  const mod = isMac ? e.metaKey : e.ctrlKey
  return (
    e.key.toLowerCase() === key &&
    mod === want('mod') &&
    e.shiftKey === want('shift') &&
    e.altKey === want('alt')
  )
}

const isEditable = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

/** Global key handler: runs the command bound to the pressed shortcut. */
export function useKeybindings(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const cmd = getCommands().find((c) => c.shortcut && matches(e, c.shortcut))
      if (!cmd) return
      // Text fields keep native undo/redo and plain-key typing.
      if (
        isEditable(e.target) &&
        (!cmd.shortcut?.startsWith('Mod') || /\+[zy]$/i.test(cmd.shortcut))
      )
        return
      e.preventDefault()
      cmd.run()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
