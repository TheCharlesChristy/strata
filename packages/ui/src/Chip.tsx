export type PaperStatus = 'read' | 'reading' | 'to-read'

const LABELS: Record<PaperStatus, string> = {
  read: 'Read',
  reading: 'Reading',
  'to-read': 'To read',
}

const style = (s: PaperStatus) => {
  const key = s === 'to-read' ? 'toread' : s
  return { background: `var(--${key}-bg)`, color: `var(--${key}-fg)` }
}

/** Reading-status chip using the design's status colours. */
export function Chip({ status }: { status: PaperStatus }) {
  return (
    <span
      data-status={status}
      style={{
        ...style(status),
        padding: '2px 10px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
      }}
    >
      {LABELS[status]}
    </span>
  )
}
