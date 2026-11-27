import { useState } from 'react'
import { Button, Icon } from '@strata/ui'
import { navigate } from '../../shell/router'
import { useGraph } from '../../stores/graph'

const TRAY_SIZE = 5

/** Bottom-centre of the graph: how many papers wait, with a tray previewing them. */
export function InboxPill() {
  const [open, setOpen] = useState(false)
  const waiting = useGraph().nodes.filter((n) => n.kind === 'paper' && n.inbox && !n.ghost)
  if (!waiting.length) return null

  return (
    <div className="inbox-pill">
      {open && (
        <div className="inbox-tray" role="region" aria-label="Inbox">
          <ul>
            {waiting.slice(0, TRAY_SIZE).map((n) => (
              <li key={n.id}>{n.label}</li>
            ))}
          </ul>
          {waiting.length > TRAY_SIZE && <p>and {waiting.length - TRAY_SIZE} more</p>}
          <Button variant="primary" onClick={() => navigate('triage')}>
            Start triage
          </Button>
        </div>
      )}
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="inbox" size={18} />
        {waiting.length} to triage
      </button>
    </div>
  )
}
