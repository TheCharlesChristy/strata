import { describe, expect, it } from 'vitest'
import { sampleManifest } from '../testing/fixture'
import type { Claim, Concept, Paper } from '../model/types'
import { buildGraph, claimStatus, THIN_RQ_PAPERS, type GraphInput } from './build'

const paper = (
  id: string,
  over: Partial<Paper['projects'][string]> = {},
  more: Partial<Paper> = {},
): Paper => ({
  id,
  title: `Paper ${id}`,
  authors: [],
  year: 2020,
  addedAt: '2026-01-01T00:00:00.000Z',
  notes: '',
  projects: { p1: { status: 'to-read', rqs: [], values: {}, ...over } },
  ...more,
})

const claim = (over: Partial<Claim> = {}): Claim => ({
  id: 'c1',
  projectId: 'p1',
  text: 'Claim one',
  rqIds: ['rq1'],
  createdFrom: 'manual',
  createdAt: '',
  evidence: [],
  discussion: '',
  ...over,
})

const input = (papers: Paper[], claims: Claim[] = [], concepts: Concept[] = []): GraphInput => ({
  ...sampleManifest(),
  projects: [...sampleManifest().projects, { id: 'p2', title: 'Other' }],
  papers,
  claims,
  concepts,
})

const ids = (g: { nodes: { id: string }[] }) => g.nodes.map((n) => n.id)

describe('buildGraph', () => {
  it('returns an empty graph for an unknown project', () => {
    expect(buildGraph(input([]), 'nope')).toEqual({ nodes: [], edges: [] })
  })

  it('builds hubs: project, RQs, dimensions and their option values', () => {
    const g = buildGraph(input([]), 'p1')
    expect(ids(g)).toEqual([
      'project:p1',
      'rq:rq1',
      'rq:rq2',
      'dimension:method',
      'value:method:case',
      'value:method:survey',
      'dimension:tags',
      'value:tags:viz',
      'value:tags:perf',
    ])
    expect(g.edges.filter((e) => e.kind === 'contains')).toHaveLength(4)
    expect(g.nodes.find((n) => n.id === 'rq:rq1')).toMatchObject({ thin: true })
  })

  it('links papers to RQs and values, colours by the default dimension', () => {
    const a = paper('a', {
      status: 'read',
      rqs: [{ rq: 'rq1', relevance: 'high' }],
      values: {
        method: [{ value: 'case', quote: 'q', page: 3 }],
        tags: [{ value: 'viz' }, { value: 'perf' }],
      },
    })
    const g = buildGraph(input([a, paper('b', { rqs: [{ rq: 'rq1', relevance: 'low' }] })]), 'p1')
    const node = g.nodes.find((n) => n.id === 'paper:a')!
    expect(node).toMatchObject({
      status: 'read',
      colourKey: 'case',
      ghost: false,
      inbox: false,
      year: 2020,
    })
    expect(node.degree).toBe(4)
    expect(g.edges).toContainEqual({
      source: 'paper:a',
      target: 'rq:rq1',
      kind: 'informs',
      relevance: 'high',
      status: 'confirmed',
    })
    expect(g.edges).toContainEqual(
      expect.objectContaining({
        source: 'paper:a',
        target: 'value:method:case',
        kind: 'value',
        evidence: { quote: 'q', page: 3, highlightId: undefined },
      }),
    )
    expect(g.nodes.find((n) => n.id === 'paper:b')!.colourKey).toBeUndefined()
    expect(
      buildGraph(input([a]), 'p1', { colourBy: 'rq' }).nodes.find((n) => n.id === 'paper:a')!
        .colourKey,
    ).toBe('rq1')
  })

  it('uses per-project data: other projects and archived papers are left out', () => {
    const other = paper('x', {}, { projects: { p2: { status: 'read', rqs: [], values: {} } } })
    const archived = paper('y', { archived: true })
    const g = buildGraph(input([other, archived, paper('z')]), 'p1')
    expect(ids(g).filter((i) => i.startsWith('paper:'))).toEqual(['paper:z'])
    expect(g.edges.every((e) => ids(g).includes(e.source) && ids(g).includes(e.target))).toBe(true)
  })

  it('flags thin RQs and inbox papers', () => {
    const papers = Array.from({ length: THIN_RQ_PAPERS }, (_, i) =>
      paper(`p${i}`, { rqs: [{ rq: 'rq1', relevance: 'medium' }] }),
    )
    const g = buildGraph(
      input([
        ...papers,
        paper('inbox'),
        paper('triaged', { triage: { decision: 'maybe', decidedAt: '' } }),
      ]),
      'p1',
    )
    expect(g.nodes.find((n) => n.id === 'rq:rq1')!.thin).toBe(false)
    expect(g.nodes.find((n) => n.id === 'rq:rq2')!.thin).toBe(true)
    expect(g.nodes.find((n) => n.id === 'paper:inbox')!.inbox).toBe(true)
    expect(g.nodes.find((n) => n.id === 'paper:triaged')!.inbox).toBe(false)
  })

  it('adds claims with status, concepts with resolved wikilinks and citations', () => {
    const a = paper('a', {}, { cites: ['b', 'missing'] })
    const c = claim({
      evidence: [
        { paper: 'a', type: 'supports' },
        { paper: 'b', type: 'opposes' },
      ],
    })
    const concept: Concept = {
      id: 'k',
      projectId: 'p1',
      title: 'Idea',
      createdAt: '',
      body: '[[a]] and [[c1]] and [[nothing]]',
    }
    const g = buildGraph(
      input([a, paper('b')], [c, claim({ id: 'gone', archived: true })], [concept]),
      'p1',
    )
    expect(g.nodes.find((n) => n.id === 'claim:c1')).toMatchObject({ claimStatus: 'contested' })
    expect(ids(g)).not.toContain('claim:gone')
    expect(g.edges).toContainEqual(
      expect.objectContaining({ source: 'paper:a', target: 'claim:c1', kind: 'supports' }),
    )
    expect(g.edges).toContainEqual(
      expect.objectContaining({ source: 'claim:c1', target: 'rq:rq1', kind: 'answers' }),
    )
    expect(g.edges).toContainEqual(
      expect.objectContaining({ source: 'paper:a', target: 'paper:b', kind: 'cites' }),
    )
    const links = g.edges
      .filter((e) => e.kind === 'link')
      .map((e) => e.target)
      .sort()
    expect(links).toEqual(['claim:c1', 'paper:a'])
    expect(g.edges.some((e) => e.target.includes('missing'))).toBe(false)
  })

  it('adds ghost papers as dashed suggestions', () => {
    const g = buildGraph(
      {
        ...input([paper('a')]),
        ghosts: [{ id: 'g1', title: 'Ghost', reason: 'cited by a', links: ['a', 'nope'] }],
      },
      'p1',
    )
    expect(g.nodes.find((n) => n.id === 'ghost:g1')).toMatchObject({ ghost: true, degree: 1 })
    expect(g.edges.filter((e) => e.status === 'suggested')).toHaveLength(1)
  })

  it('does not draw value nodes for free-text dimensions', () => {
    const i = input([])
    i.dimensions = [
      { id: 'n', projectId: 'p1', name: 'Notes', type: 'text', options: [], order: 0 },
    ]
    expect(ids(buildGraph(i, 'p1'))).toContain('dimension:n')
    expect(ids(buildGraph(i, 'p1')).some((x) => x.startsWith('value:'))).toBe(false)
  })

  it('is pure', () => {
    const i = input([paper('a', { rqs: [{ rq: 'rq1', relevance: 'high' }] })])
    const before = JSON.stringify(i)
    expect(buildGraph(i, 'p1')).toEqual(buildGraph(i, 'p1'))
    expect(JSON.stringify(i)).toBe(before)
  })
})

describe('claimStatus', () => {
  const e = (paper: string, type: 'supports' | 'opposes' | 'qualifies') =>
    ({ paper, type }) as const
  it('classifies evidence', () => {
    expect(claimStatus([])).toBe('single-source')
    expect(claimStatus([e('a', 'supports')])).toBe('single-source')
    expect(claimStatus([e('a', 'supports'), e('a', 'supports')])).toBe('single-source')
    expect(claimStatus([e('a', 'supports'), e('b', 'supports')])).toBe('consensus')
    expect(claimStatus([e('a', 'supports'), e('b', 'opposes')])).toBe('contested')
    expect(claimStatus([e('a', 'opposes')])).toBe('single-source')
  })
})
