import { useCallback, useEffect, useRef, useState } from 'react'
import type { TriageCard } from '@shared/api/triage'
import { useRevision } from '../../lib/vault'

interface Loaded {
  order: string[]
  cards: Map<string, TriageCard>
}

/**
 * The project's triage queue. Cards keep their position for the whole visit (decided ones stay,
 * so undo brings them back in place); the current card is the first one without a decision.
 */
export function useQueue(projectId: string | null) {
  const revision = useRevision()
  const order = useRef<string[]>([])
  const [loaded, setLoaded] = useState<Loaded>({ order: [], cards: new Map() })

  useEffect(() => {
    order.current = []
    setLoaded({ order: [], cards: new Map() })
  }, [projectId])

  useEffect(() => {
    if (!projectId) return
    let stale = false
    void window.strata.triage.queue(projectId, order.current).then((fetched) => {
      if (stale) return
      const cards = new Map(fetched.map((c) => [c.id, c]))
      const known = order.current.filter((id) => cards.has(id))
      order.current = [...known, ...fetched.map((c) => c.id).filter((id) => !known.includes(id))]
      setLoaded({ order: order.current, cards })
    })
    return () => void (stale = true)
  }, [projectId, revision])

  /** Shows a change right away; the next vault notification replaces it with the stored truth. */
  const patch = useCallback(
    (id: string, change: Partial<TriageCard>) =>
      setLoaded((l) => {
        const card = l.cards.get(id)
        return card ? { ...l, cards: new Map(l.cards).set(id, { ...card, ...change }) } : l
      }),
    [],
  )

  /** Moves the current card to the back of the queue without deciding. */
  const defer = useCallback(() => {
    const [first, ...rest] = order.current.filter((id) => !loaded.cards.get(id)?.decision)
    if (!first || !rest.length) return
    order.current = [...order.current.filter((id) => id !== first), first]
    setLoaded((l) => ({ ...l, order: order.current }))
  }, [loaded.cards])

  const pending = loaded.order.filter((id) => !loaded.cards.get(id)?.decision)
  return {
    current: loaded.cards.get(pending[0] ?? '') ?? null,
    total: loaded.order.length,
    done: loaded.order.length - pending.length,
    patch,
    defer,
  }
}
