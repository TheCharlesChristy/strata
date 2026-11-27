import { Button } from '@strata/ui'
import { useStore } from '../../lib/store'
import { useGraph } from '../../stores/graph'
import { useSelection } from '../../stores/selection'
import { addToInbox, busy, clearSuggestions, suggestions } from './suggestions'

/** Floating card for the selected suggestion (reason + Add to inbox), or the lookup progress. */
export function SuggestionTray() {
  const status = useStore(busy)
  const list = useStore(suggestions)
  const { nodeIds } = useSelection()
  const { nodes } = useGraph()
  const node = nodes.find((n) => n.id === nodeIds[0] && n.ghost)
  const item = node && list.find((s) => `ghost:${s.ghost.id}` === node.id)
  if (!status && !item) return null
  return (
    <div className="suggestion-tray" role="region" aria-label="Suggested paper">
      {status && <p>{status}</p>}
      {!status && item && (
        <>
          <strong>{item.ghost.title}</strong>
          <p>
            {item.ghost.year ? `${item.ghost.year} · ` : ''}
            {item.ghost.reason}
          </p>
          <div className="suggestion-actions">
            <Button variant="primary" onClick={() => void addToInbox(item.ghost.id)}>
              Add to inbox
            </Button>
            <Button onClick={clearSuggestions}>Clear suggestions</Button>
          </div>
        </>
      )}
    </div>
  )
}
