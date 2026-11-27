import { describe, expect, it } from 'vitest'
import { createManifest, type Claim } from '@strata/core'
import { codingItems } from './items'

const manifest = createManifest('Test vault', new Date('2025-01-01'))
manifest.dimensions = [
  {
    id: 'method',
    projectId: 'p1',
    name: 'Method',
    type: 'single',
    order: 0,
    options: [
      { id: 'survey', label: 'Survey' },
      { id: 'interview', label: 'Interview' },
    ],
  },
  { id: 'notes', projectId: 'p1', name: 'Notes', type: 'text', order: 1, options: [] },
  { id: 'other', projectId: 'p2', name: 'Other', type: 'single', order: 0, options: [] },
]
manifest.researchQuestions = [
  {
    id: 'rq1',
    projectId: 'p1',
    code: 'RQ1',
    text: 'How is trust built?',
    kind: 'question',
    order: 0,
  },
]
const claim = (id: string, archived?: boolean): Claim => ({
  id,
  projectId: 'p1',
  text: `Claim ${id}`,
  rqIds: [],
  createdFrom: 'manual',
  createdAt: '2025-01-01',
  archived,
  evidence: [],
  discussion: '',
})

describe('codingItems', () => {
  it('lists choice values, RQs and live claims of the project only', () => {
    const items = codingItems(manifest, [claim('a'), claim('b', true)], 'p1', '')
    expect(items.map((i) => i.id)).toEqual([
      'value:method:survey',
      'value:method:interview',
      'rq:rq1',
      'claim:a',
    ])
  })

  it('filters fuzzily and offers a new value per choice dimension', () => {
    const items = codingItems(manifest, [], 'p1', 'intv')
    expect(items[0]?.id).toBe('value:method:interview')
    expect(items.at(-1)?.action).toMatchObject({ kind: 'newValue', label: 'intv' })
  })

  it('does not offer a new value that already exists', () => {
    const items = codingItems(manifest, [], 'p1', 'survey')
    expect(items.some((i) => i.action.kind === 'newValue')).toBe(false)
  })
})
