import { useEffect, useRef } from 'react'
import type { EvidenceType, GraphNode } from '@strata/core'
import { Chip } from '@strata/ui'
import { useNodeActions } from '../../../registries/nodeActions'
import { EVIDENCE_TYPES } from '../model/connect'
import { KIND_LABEL } from '../model/visual'

export interface At {
  x: number
  y: number
}

/** Small card shown next to a hovered node. */
export function HoverCard({ node, at }: { node: GraphNode; at: At }) {
  return (
    <div className="gc-card" style={{ left: at.x + 14, top: at.y + 14 }} role="tooltip">
      <div className="gc-card-kind">{node.ghost ? 'Suggested paper' : KIND_LABEL[node.kind]}</div>
      <div className="gc-card-title">{node.label}</div>
      <div className="gc-card-meta">
        {node.kind === 'paper' && !node.ghost && node.status && node.status !== 'excluded' && (
          <Chip status={node.status} />
        )}
        {node.year && <span>{node.year}</span>}
        {node.claimStatus && <span>{node.claimStatus}</span>}
        {node.thin && <span className="gc-warn">Thin coverage</span>}
        <span>{node.degree} connections</span>
      </div>
      {node.kind === 'paper' && !node.ghost && (
        <div className="gc-card-hint">Double-click to read</div>
      )}
    </div>
  )
}

/** Right-click (or Shift+F10) menu of the actions registered for the node's kind. */
export function NodeMenu({ node, at, onClose }: { node: GraphNode; at: At; onClose(): void }) {
  const actions = useNodeActions(node)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.querySelector('button')?.focus(), [])
  const move = (e: React.KeyboardEvent) => {
    const items = [...ref.current!.querySelectorAll('button')]
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'ArrowDown') items[(i + 1) % items.length]?.focus()
    else if (e.key === 'ArrowUp') items[(i - 1 + items.length) % items.length]?.focus()
    else if (e.key === 'Escape') onClose()
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  return (
    <>
      <div
        className="gc-backdrop"
        onMouseDown={onClose}
        onContextMenu={(e) => (e.preventDefault(), onClose())}
      />
      <div
        className="gc-menu"
        role="menu"
        aria-label={node.label}
        ref={ref}
        style={{ left: at.x, top: at.y }}
        onKeyDown={move}
      >
        <div className="gc-menu-title">{node.label}</div>
        {actions.length === 0 && <div className="gc-menu-empty">No actions for this node</div>}
        {actions.map((a) => (
          <button key={a.id} role="menuitem" onClick={() => (onClose(), a.run(node))}>
            {a.title}
          </button>
        ))}
      </div>
    </>
  )
}

/** Dropping a paper on a claim asks how the paper relates to it. */
export function EvidencePicker({
  at,
  onPick,
  onClose,
}: {
  at: At
  onPick(type: EvidenceType): void
  onClose(): void
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.querySelector('button')?.focus(), [])
  const key = (e: React.KeyboardEvent) => {
    const i = Number(e.key) - 1
    if (EVIDENCE_TYPES[i]) onPick(EVIDENCE_TYPES[i]!)
    else if (e.key === 'Escape') onClose()
    else return
    e.stopPropagation()
  }
  return (
    <>
      <div className="gc-backdrop" onMouseDown={onClose} />
      <div
        className="gc-menu"
        role="dialog"
        aria-label="How does the paper relate to the claim?"
        ref={ref}
        style={{ left: at.x, top: at.y }}
        onKeyDown={key}
      >
        <div className="gc-menu-title">The paper…</div>
        {EVIDENCE_TYPES.map((t, i) => (
          <button key={t} onClick={() => onPick(t)}>
            <kbd>{i + 1}</kbd> {t[0]!.toUpperCase() + t.slice(1)} the claim
          </button>
        ))}
      </div>
    </>
  )
}
