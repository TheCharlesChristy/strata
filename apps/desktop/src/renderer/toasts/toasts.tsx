import { createStore, useStore } from '../lib/store'

interface ToastItem {
  id: number
  message: string
  action?: { label: string; run(): void }
}

const toasts = createStore<readonly ToastItem[]>([])
let nextId = 1

const MAX_VISIBLE = 3

/**
 * Shows a short message; an optional action (e.g. Undo) stays available until it fades.
 * A repeat of a visible message replaces it (so rapid edits don't stack), and at most
 * three toasts show at once.
 */
export function toast(message: string, action?: ToastItem['action']): void {
  const id = nextId++
  toasts.set((list) =>
    [...list.filter((t) => t.message !== message), { id, message, action }].slice(-MAX_VISIBLE),
  )
  setTimeout(() => dismiss(id), action ? 8000 : 4000)
}

const dismiss = (id: number) => toasts.set((list) => list.filter((t) => t.id !== id))

export function Toasts() {
  const list = useStore(toasts)
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div className="toast" key={t.id}>
          <span>{t.message}</span>
          {t.action && (
            <button
              onClick={() => {
                t.action?.run()
                dismiss(t.id)
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
