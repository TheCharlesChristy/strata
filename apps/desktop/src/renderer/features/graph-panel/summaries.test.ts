import type { Dimension, Edge, GraphData, GraphNode } from '@strata/core'
import { describe, expect, it } from 'vitest'
import { entityId, links, mixDimension, statusCounts, uncodedPapers, valueMix } from './summaries'

const node = (id: string, over: Partial<GraphNode> = {}): GraphNode => ({
  id,
  kind: id.split(':')[0] as GraphNode['kind'],
  label: id,
  degree: 0,
  ghost: false,
  ...over,
})
const edge = (source: string, target: string, kind: Edge['kind']): Edge => ({
  source,
  target,
  kind,
  status: 'confirmed',
})

const dim: Dimension = {
  id: 'method',
  projectId: 'p',
  name: 'Method',
  type: 'single',
  order: 0,
  options: [
    { id: 'case', label: 'Case study' },
    { id: 'survey', label: 'Survey' },
  ],
}

const graph: GraphData = {
  nodes: [
    node('rq:r1'),
    node('paper:a', { status: 'read' }),
    node('paper:b', { status: 'to-read' }),
    node('paper:c', { status: 'reading', inbox: true }),
    node('ghost:g', { kind: 'paper', ghost: true }),
    node('value:method:case'),
    node('value:method:survey'),
  ],
  edges: [
    edge('paper:a', 'rq:r1', 'informs'),
    edge('paper:b', 'rq:r1', 'informs'),
    edge('paper:a', 'value:method:case', 'value'),
  ],
}

describe('graph-panel summaries', () => {
  it('reads entity ids from node ids', () => {
    expect(entityId(node('paper:smith2020'))).toBe('smith2020')
    expect(entityId(node('value:method:case'))).toBe('method:case')
  })

  it('finds linked nodes in both directions and filters by kind', () => {
    expect(links(graph, 'rq:r1').map((l) => l.node.id)).toEqual(['paper:a', 'paper:b'])
    expect(links(graph, 'paper:a', ['value']).map((l) => l.node.id)).toEqual(['value:method:case'])
    expect(links(graph, 'paper:a', ['supports'])).toEqual([])
  })

  it('counts statuses and ignores excluded papers', () => {
    const papers = [node('paper:x', { status: 'excluded' }), ...graph.nodes.slice(1, 4)]
    expect(statusCounts(papers)).toEqual({ read: 1, reading: 1, 'to-read': 1 })
  })

  it('picks the mix dimension and counts values among the given papers', () => {
    expect(mixDimension([{ ...dim, type: 'text' }])).toBeUndefined()
    expect(mixDimension([dim, { ...dim, id: 'other', colourByDefault: true }])?.id).toBe('other')
    const mix = valueMix(graph, [graph.nodes[1]!, graph.nodes[2]!], dim)
    expect(mix.map((m) => [m.option.id, m.count])).toEqual([['case', 1]])
  })

  it('lists library papers without values, skipping inbox papers and ghosts', () => {
    expect(uncodedPapers(graph).map((n) => n.id)).toEqual(['paper:b'])
  })
})
