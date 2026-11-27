import { describe, expect, it } from 'vitest'
import type { Edge, GraphNode, VaultManifest } from '@strata/core'
import { clusterPapers, collapseRatio } from './cluster'
import { connectionFor, linkedTo } from './connect'
import { anchorSlot, edgeWeight, groupingDimension, isAnchor } from './lens'
import { nextInDirection } from './navigate'
import { colourKeys, CATEGORICAL } from './palette'
import { hash01, seedPosition } from './seed'

const node = (id: string, more: Partial<GraphNode> = {}): GraphNode => ({
  id,
  kind: id.split(':')[0] as GraphNode['kind'],
  label: id,
  degree: 0,
  ghost: false,
  ...more,
})
const edge = (source: string, target: string, kind: Edge['kind']): Edge => ({
  source,
  target,
  kind,
  status: 'confirmed',
})

describe('lens', () => {
  it('anchors are RQs in the RQ lens and the values of one dimension in the dimension lens', () => {
    const rq = node('rq:a')
    const v = node('value:d:x', { dimensionId: 'd' })
    const other = node('value:e:y', { dimensionId: 'e' })
    expect([rq, v, other].map((n) => isAnchor(n, { kind: 'rq' }))).toEqual([true, false, false])
    expect([rq, v, other].map((n) => isAnchor(n, { kind: 'dimension', dimensionId: 'd' }))).toEqual(
      [false, true, false],
    )
  })

  it('anchor slots are stable and distinct', () => {
    expect(anchorSlot(3)).toEqual(anchorSlot(3))
    const slots = Array.from({ length: 12 }, (_, i) => anchorSlot(i))
    for (const [i, a] of slots.entries())
      for (const b of slots.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(100)
  })

  it('weights the anchoring edge strongly and the other grouping weakly', () => {
    expect(edgeWeight('informs', { kind: 'rq' })).toBeGreaterThan(
      edgeWeight('value', { kind: 'rq' }),
    )
    const dim = { kind: 'dimension', dimensionId: 'd' } as const
    expect(edgeWeight('value', dim)).toBeGreaterThan(edgeWeight('informs', dim))
  })

  it('groups by the colour-by dimension when it is a choice, else the first choice', () => {
    const d = (id: string, type: string, colourByDefault = false) =>
      ({ id, type, colourByDefault }) as never
    const dims = [d('n', 'number'), d('a', 'single'), d('b', 'multi')]
    expect(groupingDimension(dims, 'b')).toBe('b')
    expect(groupingDimension(dims, 'n')).toBe('a')
    expect(groupingDimension([d('n', 'number')], undefined)).toBeNull()
  })
})

describe('seed', () => {
  it('is deterministic and lands near the neighbours', () => {
    expect(hash01('x')).toBe(hash01('x'))
    const p = seedPosition('paper:new', [
      { x: 100, y: 100 },
      { x: 120, y: 80 },
    ])
    expect(p).toEqual(
      seedPosition('paper:new', [
        { x: 100, y: 100 },
        { x: 120, y: 80 },
      ]),
    )
    expect(Math.hypot(p.x - 110, p.y - 90)).toBeLessThan(60)
  })
})

describe('cluster', () => {
  const nodes = [node('rq:a'), node('rq:b'), node('paper:1'), node('paper:2'), node('paper:3')]
  const edges = [edge('paper:1', 'rq:a', 'informs'), edge('rq:b', 'paper:2', 'informs')]

  it('groups papers by anchor and keeps the unlinked ones apart', () => {
    const c = clusterPapers(nodes, edges, new Set(['rq:a', 'rq:b']), 'informs')
    expect(c.get('rq:a')).toEqual(['paper:1'])
    expect(c.get('rq:b')).toEqual(['paper:2'])
    expect(c.get(null)).toEqual(['paper:3'])
  })

  it('collapses sooner for bigger graphs', () => {
    expect(collapseRatio(1000, 800)).toBeLessThan(collapseRatio(100, 800))
    expect(collapseRatio(1000, 800)).toBeLessThan(1) // 1,000 papers start as bubbles at "fit"
    expect(collapseRatio(30, 800)).toBeGreaterThan(1)
  })
})

describe('connectionFor', () => {
  const paper = node('paper:smith2020')
  it('maps drops to the three connection kinds', () => {
    expect(connectionFor(paper, node('rq:r1'))).toEqual({
      kind: 'rq',
      paperId: 'smith2020',
      rqId: 'r1',
    })
    expect(connectionFor(paper, node('value:d:o', { dimensionId: 'd', colourKey: 'o' }))).toEqual({
      kind: 'value',
      paperId: 'smith2020',
      dimensionId: 'd',
      optionId: 'o',
    })
    expect(connectionFor(paper, node('claim:c1'))).toEqual({
      kind: 'claim',
      paperId: 'smith2020',
      claimId: 'c1',
    })
  })
  it('refuses ghosts, non-papers and other targets', () => {
    expect(connectionFor(node('paper:g', { ghost: true }), node('rq:r1'))).toBeNull()
    expect(connectionFor(node('claim:c'), node('rq:r1'))).toBeNull()
    expect(connectionFor(paper, node('concept:k'))).toBeNull()
  })
})

describe('navigate', () => {
  const spots = [
    { id: 'a', x: 0, y: 0 },
    { id: 'b', x: 100, y: 10 },
    { id: 'c', x: 40, y: 200 },
  ]
  it('moves to the nearest node in the arrow direction', () => {
    expect(nextInDirection(spots, 'a', 1, 0)).toBe('b')
    expect(nextInDirection(spots, 'a', 0, 1)).toBe('c')
    expect(nextInDirection(spots, 'a', -1, 0)).toBeNull()
  })
})

describe('colourKeys', () => {
  const manifest = {
    researchQuestions: [{ id: 'q1', projectId: 'p', order: 0 }],
    dimensions: [
      {
        id: 'd',
        projectId: 'p',
        colourByDefault: true,
        options: [{ id: 'x' }, { id: 'y', colour: '#123456' }],
      },
    ],
  } as unknown as VaultManifest
  it('maps option ids to palette colours, honouring an option colour', () => {
    const m = colourKeys(manifest, 'p', undefined)
    expect(m.get('x')).toBe(CATEGORICAL[0])
    expect(m.get('y')).toBe('#123456')
  })
  it('maps RQ ids when colouring by research question', () => {
    expect(colourKeys(manifest, 'p', 'rq').get('q1')).toBe(CATEGORICAL[0])
  })
})

describe('linkedTo', () => {
  it('lists confirmed neighbours in either direction', () => {
    const edge = (source: string, target: string, status: Edge['status']) =>
      ({ source, target, kind: 'informs', status }) as Edge
    const edges = [
      edge('paper:a', 'rq:r1', 'confirmed'),
      edge('claim:c', 'paper:a', 'confirmed'),
      edge('paper:a', 'rq:r2', 'suggested'),
    ]
    expect([...linkedTo('paper:a', edges)].sort()).toEqual(['claim:c', 'rq:r1'])
  })
})
