import { describe, expect, it } from 'vitest'
import { fuzzyFilter, fuzzyScore } from './fuzzy'

describe('fuzzy', () => {
  it('matches letters in order and rejects others', () => {
    expect(fuzzyScore('mth', 'Method')).toBeGreaterThan(0)
    expect(fuzzyScore('htm', 'Method')).toBe(-1)
  })

  it('ranks prefix and word-start matches first', () => {
    const out = fuzzyFilter(['Open vault', 'Go to Graph', 'Graph'], 'gr', (s) => s)
    expect(out[0]).toBe('Graph')
    expect(out).toHaveLength(2)
  })

  it('ignores spaces and keeps order for an empty query', () => {
    expect(fuzzyScore('go gr', 'Go to Graph')).toBeGreaterThan(0)
    expect(fuzzyFilter(['b', 'a'], '  ', (s) => s)).toEqual(['b', 'a'])
  })
})
