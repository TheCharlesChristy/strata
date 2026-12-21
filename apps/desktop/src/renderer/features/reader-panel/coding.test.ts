import { createManifest, type Paper } from '@strata/core'
import { expect, it } from 'vitest'
import { allCodings, codingFor, selectedKeys } from './coding'

const dim = (id: string, type: 'single' | 'multi' | 'number', order: number, more = {}) => ({
  id,
  projectId: 'p',
  name: id,
  type,
  order,
  options: [],
  ...more,
})

const manifest = {
  ...createManifest('v', new Date(0)),
  researchQuestions: [
    { id: 'rq1', projectId: 'p', code: 'RQ1', text: 'Why?', kind: 'question' as const, order: 0 },
  ],
  dimensions: [
    dim('method', 'single', 0, { options: [{ id: 'survey', label: 'Survey' }] }),
    dim('year', 'number', 1),
    dim('tags', 'multi', 2, {
      colourByDefault: true,
      options: [{ id: 'a', label: 'A', colour: '#123456' }],
    }),
  ],
}
const paper = {
  projects: {
    p: {
      status: 'read',
      rqs: [{ rq: 'rq1', relevance: 'high' }],
      values: { tags: [{ value: 'a' }] },
    },
  },
} as unknown as Paper

it('picks the requested dimension, else the default, else the first choice dimension', () => {
  expect(codingFor(manifest, 'p', 'method')?.id).toBe('method')
  expect(codingFor(manifest, 'p', undefined)).toMatchObject({ id: 'tags', multi: true })
  expect(codingFor(manifest, 'p', 'year')?.id).toBe('tags')
  expect(codingFor({ ...manifest, dimensions: [] }, 'p', undefined)).toBeNull()
  expect(codingFor(manifest, 'other', undefined)).toBeNull()
})

it('uses option colours, falling back to the categorical palette', () => {
  expect(codingFor(manifest, 'p', 'tags')!.choices[0]!.colour).toBe('#123456')
  expect(codingFor(manifest, 'p', 'method')!.choices[0]!.colour).toBe('var(--cat-1)')
})

it('treats research questions as a multi coding', () => {
  expect(codingFor(manifest, 'p', 'rq')).toMatchObject({
    id: 'rq',
    multi: true,
    choices: [{ key: 'rq1', label: 'RQ1 Why?' }],
  })
})

it("reads the paper's selected keys", () => {
  expect([...selectedKeys(paper, 'p', codingFor(manifest, 'p', 'tags')!)]).toEqual(['a'])
  expect([...selectedKeys(paper, 'p', codingFor(manifest, 'p', 'rq')!)]).toEqual(['rq1'])
  expect(selectedKeys(paper, 'zzz', codingFor(manifest, 'p', 'rq')!).size).toBe(0)
})

it('lists the questions, then every choice category that has options', () => {
  expect(allCodings(manifest, 'p').map((c) => c.id)).toEqual(['rq', 'method', 'tags'])
  expect(allCodings({ ...manifest, researchQuestions: [] }, 'p').map((c) => c.id)).toEqual([
    'method',
    'tags',
  ])
  expect(allCodings(manifest, 'other')).toEqual([])
})
