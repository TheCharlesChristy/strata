import { describe, expect, it } from 'vitest'
import type { Paper } from '../model/types'
import { sampleManifest } from '../testing/fixture'
import { buildMatrix, buildTable, filterRows, formatTable, sortRows, textTable } from '.'

const m = sampleManifest()
const paper = (id: string, over: Partial<Paper['projects'][string]>, year = 2020): Paper => ({
  id,
  title: `Paper ${id} | pipes`,
  authors: [{ family: 'Okafor' }, { family: 'Lind' }],
  year,
  addedAt: '2026-01-01',
  notes: '',
  projects: { p1: { status: 'to-read', rqs: [], values: {}, ...over } },
})
const papers = [
  paper('a', {
    status: 'read',
    rqs: [{ rq: 'rq1', relevance: 'high' }],
    values: { method: [{ value: 'case' }], tags: [{ value: 'viz' }, { value: 'perf' }] },
  }),
  paper(
    'b',
    { rqs: [{ rq: 'rq1', relevance: 'low' }], values: { method: [{ value: 'survey' }] } },
    2018,
  ),
  paper('c', { archived: true }),
  paper('d', {}, 2022),
]
const input = { rqs: m.researchQuestions, dimensions: m.dimensions, papers }

describe('table', () => {
  const table = buildTable(input, 'p1')
  it('skips archived papers and labels cells', () => {
    expect(table.rows.map((r) => r.id)).toEqual(['a', 'b', 'd'])
    expect(textTable(table, table.rows).body[0]).toEqual([
      'Paper a | pipes',
      'Okafor, Lind',
      '2020',
      'Read',
      'RQ1',
      'Case study',
      'Visualisation, Performance',
    ])
  })
  it('filters by text and status', () => {
    expect(filterRows(table, { text: 'survey', statuses: [] }).map((r) => r.id)).toEqual(['b'])
    expect(filterRows(table, { text: '', statuses: ['read'] }).map((r) => r.id)).toEqual(['a'])
  })
  it('sorts with empty values last in both directions', () => {
    expect(sortRows(table, table.rows, 'year', 'asc').map((r) => r.id)).toEqual(['b', 'a', 'd'])
    expect(sortRows(table, table.rows, 'method', 'asc').map((r) => r.id)).toEqual(['a', 'b', 'd'])
    expect(sortRows(table, table.rows, 'method', 'desc').map((r) => r.id)).toEqual(['b', 'a', 'd'])
  })
  it('exports escaped markdown, csv and latex', () => {
    const t = {
      headers: ['A', 'B'],
      body: [
        ['x | y', 'say "hi", ok'],
        ['50% & a_b', ''],
      ],
    }
    expect(formatTable(t, 'markdown')).toContain('| x \\| y | say "hi", ok |')
    expect(formatTable(t, 'csv')).toBe('A,B\r\nx | y,"say ""hi"", ok"\r\n50% & a_b,\r\n')
    expect(formatTable(t, 'latex')).toContain('50\\% \\& a\\_b &  \\\\')
  })
})

describe('matrix', () => {
  it('counts papers per cell and exposes gaps', () => {
    const x = buildMatrix(input, 'p1', 'rq', 'method')
    expect(x.cols.map((c) => c.id)).toEqual(['case', 'survey'])
    expect(x.cells).toEqual([
      [['a'], ['b']],
      [[], []],
    ])
    expect(x.max).toBe(1)
  })
  it('counts multi-valued papers in each cell', () => {
    const x = buildMatrix(input, 'p1', 'method', 'tags')
    expect(x.cells[0]).toEqual([['a'], ['a']])
    expect(x.cells[1]).toEqual([[], []])
  })
  it('is empty for an unknown axis', () => {
    expect(buildMatrix(input, 'p1', 'nope', 'rq')).toMatchObject({ rows: [], max: 0 })
  })
})
