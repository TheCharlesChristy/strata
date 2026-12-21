import { navigate } from '../../shell/router'
import { useInboxCount } from '../../stores/graph'

/** Bottom-centre of the map: a way into the review when new papers are waiting. */
export function InboxPill() {
  const waiting = useInboxCount()
  if (!waiting) return null
  return (
    <div className="inbox-pill">
      <button onClick={() => navigate('triage')}>
        {waiting} new paper{waiting === 1 ? '' : 's'} to review →
      </button>
    </div>
  )
}
