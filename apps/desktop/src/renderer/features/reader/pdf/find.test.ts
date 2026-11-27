import { describe, expect, it } from 'vitest'
import { findHits } from './find'

describe('findHits', () => {
  const pages = [['Graph methods', 'for review'], ['A graph, another GRAPH'], []]

  it('finds every occurrence, ignoring case', () => {
    expect(findHits(pages, 'graph')).toEqual([
      { page: 1, item: 0 },
      { page: 2, item: 0 },
      { page: 2, item: 0 },
    ])
  })

  it('returns nothing for a blank query or no match', () => {
    expect(findHits(pages, '  ')).toEqual([])
    expect(findHits(pages, 'xyz')).toEqual([])
  })
})
