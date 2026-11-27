import type { GraphData, GraphNode } from '@strata/core'
import { neighbourhood, ringLayout } from './neighbourhood'

interface Props {
  graph: GraphData
  /** Id of the node in the middle (`paper:<id>` for the reader). */
  centreId: string
  /** Fill colour for a node (e.g. from its colour-by value); defaults to muted. */
  colourOf?: (node: GraphNode) => string | undefined
  onSelect?: (nodeId: string) => void
}

const W = 340
const H = 250
const FALLBACK = 'var(--muted)'
const short = (s: string) => (s.length > 20 ? `${s.slice(0, 19)}…` : s)

/** Outline of a node centred on 0,0; `s` scales it (the centre node is drawn larger). */
function Shape({ node, colour, s }: { node: GraphNode; colour: string; s: number }) {
  const line = {
    stroke: colour,
    strokeWidth: 2,
    strokeDasharray: node.ghost ? '3 2' : undefined,
  }
  switch (node.kind) {
    case 'paper':
      return (
        <circle
          r={9 * s}
          {...line}
          fill={node.status === 'to-read' ? 'var(--surface)' : colour}
          fillOpacity={node.status === 'reading' ? 0.55 : 1}
        />
      )
    case 'value':
    case 'dimension': {
      const d = 11 * s
      return (
        <polygon
          points={`0,${-d} ${d},0 0,${d} ${-d},0`}
          {...line}
          fill={node.kind === 'value' ? colour : 'var(--surface)'}
        />
      )
    }
    case 'claim':
      return (
        <polygon
          points="-12,-8 6,-8 13,0 6,8 -12,8"
          {...line}
          fill="var(--surface)"
          strokeLinejoin="round"
        />
      )
    case 'concept':
      return (
        <rect
          x={-10}
          y={-9}
          width={20}
          height={18}
          fill="var(--concept-bg)"
          stroke="var(--concept-border)"
          strokeWidth={1.5}
        />
      )
    case 'project':
      return (
        <rect x={-16 * s} y={-8 * s} width={32 * s} height={16 * s} rx={8 * s} fill="var(--text)" />
      )
    default: // rq
      return (
        <rect
          x={-15 * s}
          y={-8 * s}
          width={30 * s}
          height={16 * s}
          rx={8 * s}
          fill="var(--surface)"
          stroke={node.thin ? 'var(--warn-fg)' : 'var(--accent)'}
          strokeWidth={2}
          strokeDasharray={node.thin || node.ghost ? '3 2' : undefined}
        />
      )
  }
}

/** Small SVG star of a node and its direct neighbours; click or press Enter on a neighbour to select it. */
export function LocalGraph({ graph, centreId, colourOf, onSelect }: Props) {
  const hood = neighbourhood(graph, centreId)
  if (!hood) return null
  const ring = ringLayout(hood.nodes.length, 120, 80)
  const placed = [
    { node: hood.centre, x: 0, y: 0 },
    ...hood.nodes.map((node, i) => ({ node, ...ring[i]! })),
  ]
  const at = new Map(placed.map((p) => [p.node.id, p]))
  return (
    <svg
      viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`}
      width="100%"
      role="group"
      aria-label={`Neighbours of ${hood.centre.label}${hood.hidden ? `, ${hood.hidden} more not shown` : ''}`}
    >
      {hood.edges.map((e, i) => {
        const a = at.get(e.source)!
        const b = at.get(e.target)!
        return (
          <line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={e.kind === 'opposes' ? 'var(--warn-fg)' : 'var(--muted)'}
            strokeOpacity={0.6}
            strokeDasharray={e.status === 'suggested' ? '4 3' : undefined}
          />
        )
      })}
      {placed.map(({ node, x, y }, i) => {
        const centre = i === 0
        const pick = !centre && onSelect ? () => onSelect(node.id) : undefined
        return (
          <g
            key={node.id}
            transform={`translate(${x} ${y})`}
            role={pick && 'button'}
            tabIndex={pick && 0}
            aria-label={`${node.kind}: ${node.label}`}
            style={{ cursor: pick && 'pointer' }}
            onClick={pick}
            onKeyDown={
              pick &&
              ((ev) => {
                if (ev.key === 'Enter' || ev.key === ' ') {
                  ev.preventDefault()
                  pick()
                }
              })
            }
          >
            <Shape node={node} colour={colourOf?.(node) ?? FALLBACK} s={centre ? 1.4 : 1} />
            <text
              y={centre ? 26 : 22}
              textAnchor="middle"
              fontSize={10.5}
              fill="var(--text)"
              stroke="var(--surface)"
              strokeWidth={3}
              style={{ paintOrder: 'stroke' }}
            >
              {short(node.label)}
            </text>
          </g>
        )
      })}
      {hood.hidden > 0 && (
        <text x={W / 2 - 4} y={H / 2 - 4} textAnchor="end" fontSize={10.5} fill="var(--muted)">
          +{hood.hidden} more
        </text>
      )}
    </svg>
  )
}
