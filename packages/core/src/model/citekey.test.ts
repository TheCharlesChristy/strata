import { describe, expect, it } from 'vitest'
import { makeCitekey } from './citekey'
import { slugify, uniqueId } from './slug'

const base = { authors: [{ family: 'Okafor' }], year: 2021, title: 'The Graph of Small Worlds' }

describe('makeCitekey', () => {
  it('joins surname, year and first significant word', () => {
    expect(makeCitekey(base, new Set())).toBe('okafor2021graph')
  })
  it('strips diacritics and punctuation', () => {
    const p = { authors: [{ family: "Núñez-O'Brien" }], year: 2019, title: 'Über Models' }
    expect(makeCitekey(p, new Set())).toBe('nunezobrien2019uber')
  })
  it('falls back for missing author, year and title words', () => {
    expect(makeCitekey({ authors: [], title: 'On the' }, new Set())).toBe('anonndon')
  })
  it('adds a, b, c ... suffixes on collision and never reuses a key', () => {
    const taken = new Set<string>()
    const keys = [1, 2, 3].map(() => {
      const k = makeCitekey(base, taken)
      taken.add(k)
      return k
    })
    expect(keys).toEqual(['okafor2021graph', 'okafor2021grapha', 'okafor2021graphb'])
  })
  it('continues past z', () => {
    const taken = new Set(['k', ...'abcdefghijklmnopqrstuvwxyz'.split('').map((c) => 'k' + c)])
    expect(uniqueId('k', taken)).toBe('kaa')
  })
})

describe('slugify', () => {
  it('makes short ascii slugs', () => {
    expect(slugify('  Graphs ARE useful! ')).toBe('graphs-are-useful')
    expect(slugify('x'.repeat(100), 10)).toBe('xxxxxxxxxx')
    expect(slugify('???')).toBe('')
  })
})
