import type { Axis, Dimension, PaperStatus, TableRow } from '@strata/core'
import { cellText } from '@strata/core'
import { mutate } from '../../lib/mutate'
import { setPaperStatus } from '../../lib/paperStatus'

interface Props {
  row: TableRow
  axis: Axis
  /** The dimension behind the axis; undefined for status and RQ. */
  dim: Dimension | undefined
  projectId: string
}

const api = () => window.strata.papers

/** Dimension values are stored as option ids, except yes/no (boolean) and free values. */
const stored = (dim: Dimension, key: string) => (dim.type === 'yesno' ? key === 'true' : key)

/** One editable table cell; every change is an undoable vault command. */
export function Cell({ row, axis, dim, projectId }: Props) {
  const keys = row.keys[axis.id] ?? []
  const text = cellText(axis, row)
  const label = `${axis.label} of ${row.title}`

  if (axis.id === 'status')
    return (
      <select
        className="cell-input"
        aria-label={label}
        value={keys[0]}
        onChange={(e) => void setPaperStatus(row.id, projectId, e.target.value as PaperStatus)}
      >
        {axis.buckets.map((b) => (
          <option key={b.id} value={b.id}>
            {b.label}
          </option>
        ))}
      </select>
    )

  const multi = axis.id === 'rq' || dim?.type === 'multi'
  if (multi) {
    const toggle = (key: string, on: boolean) =>
      mutate(
        on ? 'Add value' : 'Remove value',
        axis.id === 'rq'
          ? () =>
              on
                ? api().linkRq(row.id, projectId, key, 'medium')
                : api().unlinkRq(row.id, projectId, key)
          : () =>
              on
                ? api().setValue(row.id, projectId, axis.id, { value: key })
                : api().clearValue(row.id, projectId, axis.id, key),
      )
    return (
      <details
        className="cell-multi"
        onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.removeAttribute('open')}
      >
        <summary aria-label={label}>{text || <span className="cell-empty">Add</span>}</summary>
        <div className="cell-pop">
          {axis.buckets.map((b) => (
            <label key={b.id}>
              <input
                type="checkbox"
                checked={keys.includes(b.id)}
                onChange={(e) => void toggle(b.id, e.target.checked)}
              />
              {b.label}
            </label>
          ))}
        </div>
      </details>
    )
  }

  if (dim && axis.buckets.length)
    return (
      <select
        className="cell-input"
        aria-label={label}
        data-empty={!keys.length || undefined}
        value={keys[0] ?? ''}
        onChange={(e) =>
          void mutate('Set dimension value', () =>
            e.target.value
              ? api().setValue(row.id, projectId, axis.id, { value: stored(dim, e.target.value) })
              : api().clearValue(row.id, projectId, axis.id),
          )
        }
      >
        <option value="">{keys.length ? 'Clear' : 'Add'}</option>
        {axis.buckets.map((b) => (
          <option key={b.id} value={b.id}>
            {b.label}
          </option>
        ))}
      </select>
    )

  if (dim)
    return (
      <input
        key={text}
        className="cell-input"
        aria-label={label}
        type={dim.type === 'number' ? 'number' : 'text'}
        defaultValue={text}
        placeholder="Add"
        onBlur={(e) => {
          const v = e.target.value.trim()
          if (v === text) return
          void mutate('Set dimension value', () =>
            v
              ? api().setValue(row.id, projectId, axis.id, {
                  value: dim.type === 'number' ? Number(v) : v,
                })
              : api().clearValue(row.id, projectId, axis.id),
          )
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
    )

  return <>{text}</>
}
