import type { ReactNode } from 'react'
import type { Dimension, GraphNode } from '@strata/core'
import { Chip } from '@strata/ui'
import { selectNodes } from '../../stores/selection'
import { byLabel, type Link, type StatusCounts, type valueMix } from './summaries'
export function Header({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: string
  children?: ReactNode
}) {
  return (
    <header className="gp-header">
      <button className="gp-close" aria-label="Close details" onClick={() => selectNodes([])}>
        ×
      </button>
      <small>{eyebrow}</small>
      <h2>{title}</h2>
      {children}
    </header>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="gp-section">
      <h3>{title}</h3>
      {children}
    </section>
  )
}

/** One row that selects its node when clicked (also by keyboard). */
export function NodeItem({
  node,
  meta,
  children,
}: {
  node: GraphNode
  meta?: ReactNode
  children?: ReactNode
}) {
  return (
    <button className="gp-item" onClick={() => selectNodes([node.id])}>
      <span className="gp-item-label">{node.label}</span>
      {node.kind === 'paper' && node.status && node.status !== 'excluded' && (
        <Chip status={node.status} />
      )}
      {meta && <span className="gp-meta">{meta}</span>}
      {children}
    </button>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="gp-empty">{children}</p>
}

export function PaperList({ papers, empty }: { papers: readonly GraphNode[]; empty: string }) {
  if (!papers.length) return <Empty>{empty}</Empty>
  return (
    <ul className="gp-list">
      {[...papers].sort(byLabel).map((p) => (
        <li key={p.id}>
          <NodeItem node={p} meta={p.year} />
        </li>
      ))}
    </ul>
  )
}

/** A quoted passage of evidence, with its page when known. */
export function Quote({ link }: { link: Link }) {
  const e = link.edge.evidence
  return e?.quote ? (
    <blockquote className="gp-quote">
      {e.quote}
      {e.page !== undefined && <cite> p. {e.page}</cite>}
    </blockquote>
  ) : null
}

export interface Part {
  key: string
  label: string
  count: number
  colour: string
}

const STATUS_PARTS: readonly [keyof StatusCounts, string, string][] = [
  ['read', 'Read', 'var(--read-fg)'],
  ['reading', 'Reading', 'var(--reading-fg)'],
  ['to-read', 'To read', 'var(--muted)'],
]

export const statusParts = (counts: StatusCounts): Part[] =>
  STATUS_PARTS.map(([key, label, colour]) => ({ key, label, colour, count: counts[key] }))

/** Option colours fall back to the categorical palette in option order. */
export const mixParts = (mix: ReturnType<typeof valueMix>, dimension: Dimension): Part[] =>
  mix.map(({ option, count }) => ({
    key: option.id,
    label: option.label,
    count,
    colour: option.colour ?? `var(--cat-${(dimension.options.indexOf(option) % 5) + 1})`,
  }))

/** Stacked bar with a legend; parts with a zero count are skipped. */
export function SplitBar({ parts, label }: { parts: readonly Part[]; label: string }) {
  const shown = parts.filter((p) => p.count > 0)
  const total = shown.reduce((sum, p) => sum + p.count, 0)
  if (!total) return null
  return (
    <div
      role="img"
      aria-label={`${label}: ${shown.map((p) => `${p.count} ${p.label}`).join(', ')}`}
    >
      <div className="gp-bar">
        {shown.map((p) => (
          <span key={p.key} style={{ flex: p.count, background: p.colour }} />
        ))}
      </div>
      <ul className="gp-legend">
        {shown.map((p) => (
          <li key={p.key}>
            <i style={{ background: p.colour }} />
            {p.label} <b>{p.count}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}
