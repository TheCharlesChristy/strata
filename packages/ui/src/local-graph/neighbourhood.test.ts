import type { Edge, GraphNode } from '@strata/core'
import { describe, expect, it } from 'vitest'
import { neighbourhood, ringLayout } from './neighbourhood'

const node = (id: string, kind: GraphNode['kind']): GraphNode => ({
  id,
  kind,
  label: id,
  degree: 0,
  ghost: false,
})
const edge = (source: string, target: string): Edge => ({
  source,
  target,
  kind: 'cites',
  status: 'confirmed',
})

describe('neighbourhood', () => {
  const data = {
    nodes: [
      node('paper:a', 'paper'),
      node('rq:1', 'rq'),
      node('paper:b', 'paper'),
      node('paper:c', 'paper'),
    ],
    edges: [edge('paper:a', 'rq:1'), edge('paper:b', 'paper:a'), edge('paper:b', 'paper:c')],
  }

  it('keeps the node, its neighbours (either direction) and its own edges only', () => {
    const n = neighbourhood(data, 'paper:a')!
    expect(n.centre.id).toBe('paper:a')
    expect(n.nodes.map((x) => x.id)).toEqual(['paper:b', 'rq:1'])
    expect(n.edges).toHaveLength(2)
    expect(n.hidden).toBe(0)
  })

  it('caps the neighbours and reports how many are hidden', () => {
    const n = neighbourhood(data, 'paper:a', 1)!
    expect(n.nodes).toHaveLength(1)
    expect(n.edges).toHaveLength(1)
    expect(n.hidden).toBe(1)
  })

  it('returns null for an unknown node', () => {
    expect(neighbourhood(data, 'paper:zzz')).toBeNull()
  })
})

describe('ringLayout', () => {
  it('starts at the top and spaces points evenly', () => {
    const [top, right] = ringLayout(4, 10, 10)
    expect(top!.x).toBeCloseTo(0)
    expect(top!.y).toBeCloseTo(-10)
    expect(right!.x).toBeCloseTo(10)
    expect(ringLayout(0, 1, 1)).toEqual([])
  })
})
