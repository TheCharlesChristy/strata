import { useEffect, useState } from 'react'
import { useRevision } from '../../lib/vault'

/** Loads data for a panel and reloads it when `key` or the vault changes; undefined until the first load. */
export function useFetched<T>(load: () => Promise<T>, key: string): T | undefined {
  const revision = useRevision()
  const [state, setState] = useState<{ key: string; value: T }>()
  useEffect(() => {
    let stale = false
    void load().then((value) => !stale && setState({ key, value }))
    return () => void (stale = true)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` identifies what `load` fetches
  }, [key, revision])
  return state?.key === key ? state.value : undefined
}
