import { useState } from 'react'
import { QuickPick } from './QuickPick'
import { createStore, useStore } from './store'

/** Why a paper is excluded; shared by triage and every other way to exclude. */
export const EXCLUDE_REASONS = [
  'Off topic',
  'Wrong population or setting',
  'Not a primary study',
  'Duplicate',
  'Other',
]

const pending = createStore<((reason: string | null) => void) | null>(null)

/** Asks for an exclusion reason; resolves null when the user cancels. */
export const askExcludeReason = (): Promise<string | null> =>
  new Promise((resolve) => pending.set(() => resolve))

/** Overlay for askExcludeReason; mounted once through the app.overlay slot. */
export function ExcludeReason() {
  const resolve = useStore(pending)
  const [query, setQuery] = useState('')
  const finish = (reason: string | null) => {
    resolve?.(reason)
    pending.set(null)
    setQuery('')
  }
  return (
    <QuickPick
      open={resolve !== null}
      onClose={() => finish(null)}
      label="Reason for excluding"
      placeholder="Reason for excluding…"
      query={query}
      onQuery={setQuery}
      items={EXCLUDE_REASONS.filter((r) => r.toLowerCase().includes(query.toLowerCase())).map(
        (r) => ({ id: r, label: r, run: () => finish(r) }),
      )}
      empty="No matching reason"
    />
  )
}
