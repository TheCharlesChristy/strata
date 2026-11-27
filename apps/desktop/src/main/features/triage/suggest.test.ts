import { describe, expect, it } from 'vitest'
import { suggestRqs } from './suggest'

const rqs = [
  { id: 'rq1', text: 'How does urban green space affect wellbeing?' },
  { id: 'rq2', text: 'Which sensors measure soil moisture?' },
]

describe('suggestRqs', () => {
  it('suggests the question sharing content words, with a reason', () => {
    const s = suggestRqs({ title: 'Green spaces and urban wellbeing', abstract: 'A survey.' }, rqs)
    expect(s).toHaveLength(1)
    expect(s[0]).toMatchObject({ rq: 'rq1' })
    expect(s[0]!.reason).toContain('"green"')
  })

  it('suggests nothing for an unrelated paper or a single stray word', () => {
    expect(suggestRqs({ title: 'Quantum error correction' }, rqs)).toEqual([])
    expect(suggestRqs({ title: 'Measure of things' }, rqs)).toEqual([])
  })
})
