import { describe, expect, it } from 'vitest'
import { createManifest } from '@strata/core'
import {
  addDimension,
  addOption,
  addProject,
  addRq,
  deleteRq,
  dimensionsOf,
  moveRq,
  removeOption,
  rqsOf,
  setColourBy,
  updateDimension,
  updateOption,
} from './model'

const empty = () => createManifest('Test', new Date('2026-01-01T00:00:00Z'))

function sample() {
  let m = addProject(empty(), 'Graph review').manifest
  m = addRq(m, 'graph-review', 'How are graphs used?').manifest
  m = addRq(m, 'graph-review', 'What breaks at scale?').manifest
  m = addDimension(m, 'graph-review', 'Method', 'single').manifest
  return m
}

describe('setup model', () => {
  it('makes unique ids and numbers RQs', () => {
    let m = addProject(empty(), 'Graph review').manifest
    expect(addProject(m, 'Graph review').id).toBe('graph-reviewa')
    m = addRq(m, 'graph-review', 'First').manifest
    m = addRq(m, 'graph-review', 'Second').manifest
    expect(rqsOf(m, 'graph-review').map((r) => r.code)).toEqual(['RQ1', 'RQ2'])
  })

  it('reorders and deletes RQs', () => {
    const m = sample()
    const [a, b] = rqsOf(m, 'graph-review')
    const moved = moveRq(m, b!.id, -1).manifest
    expect(rqsOf(moved, 'graph-review').map((r) => r.id)).toEqual([b!.id, a!.id])
    expect(rqsOf(deleteRq(moved, a!.id).manifest, 'graph-review')).toHaveLength(1)
  })

  it('keeps option ids stable on rename and reports migrations on removal', () => {
    let m = sample()
    const dim = dimensionsOf(m, 'graph-review')[0]!
    const a = addOption(m, dim.id, 'Case study')
    m = addOption(a.manifest, dim.id, 'Survey').manifest
    m = updateOption(m, dim.id, a.id!, { label: 'Case studies' }).manifest
    expect(dimensionsOf(m, 'graph-review')[0]!.options[0]).toMatchObject({
      id: 'case-study',
      label: 'Case studies',
      colour: '#3451C6',
    })
    const merged = removeOption(m, dim.id, 'survey', 'case-study')
    expect(merged.manifest.dimensions[0]!.options.map((o) => o.id)).toEqual(['case-study'])
    expect(merged.migrations).toEqual([
      { projectId: 'graph-review', dimensionId: dim.id, from: ['survey'], to: 'case-study' },
    ])
  })

  it('drops options when a dimension becomes free text, and keeps one colour-by', () => {
    let m = sample()
    const dim = dimensionsOf(m, 'graph-review')[0]!
    m = addOption(m, dim.id, 'Case study').manifest
    m = updateDimension(m, dim.id, { type: 'text' }).manifest
    expect(m.dimensions[0]!.options).toEqual([])
    m = addDimension(m, 'graph-review', 'Year band', 'single').manifest
    m = setColourBy(m, 'graph-review', m.dimensions[1]!.id).manifest
    m = setColourBy(m, 'graph-review', m.dimensions[0]!.id).manifest
    expect(m.dimensions.map((d) => d.colourByDefault)).toEqual([true, undefined])
  })
})
