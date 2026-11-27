import { describe, expect, it } from 'vitest'
import { fetchRelated, ghostLayer, rankRelated, type RelatedWork } from './index'

const library = [
  {
    id: 'rowan2020graphs',
    title: 'Graphs of reading',
    openalexId: 'https://openalex.org/W1',
    doi: '10.1/a',
  },
  { id: 'okafor2021notes', title: 'Notes at scale', openalexId: 'W2' },
  { id: 'lind2019maps', title: 'Maps of maps', doi: 'https://doi.org/10.1/C' },
]
const work = (id: string, over: Partial<RelatedWork> = {}): RelatedWork => ({
  openalexId: id,
  title: `Work ${id}`,
  authors: [],
  references: [],
  ...over,
})

describe('rankRelated', () => {
  const source = library[0]!
  it('drops library papers, ranks by overlap then year, and explains why', () => {
    const ghosts = rankRelated(
      [
        work('W1'),
        work('W9', { doi: '10.1/c' }),
        work('W10', { year: 2018 }),
        work('W11', { year: 2022 }),
        work('W12', { references: ['https://openalex.org/W2', 'W1'], year: 2000 }),
      ],
      library,
      source,
      'citedBy',
    )
    expect(ghosts.map((g) => g.id)).toEqual(['W12', 'W11', 'W10'])
    expect(ghosts[0]).toMatchObject({
      links: ['rowan2020graphs', 'okafor2021notes'],
      reason: 'Cites "Graphs of reading" and cites 1 other paper in your library',
    })
    expect(ghosts[1]!.reason).toBe('Cites "Graphs of reading"')
  })

  it('caps the number of suggestions', () => {
    const many = Array.from({ length: 30 }, (_, i) => work(`W${100 + i}`))
    expect(rankRelated(many, library, source, 'references')).toHaveLength(12)
  })
})

describe('ghostLayer', () => {
  it('draws suggested edges from the citing to the cited paper', () => {
    const g = { id: 'W5', title: 'T', reason: 'r', links: ['a', 'b'] }
    const refs = ghostLayer([g], 'references')
    expect(refs.nodes[0]).toMatchObject({ id: 'ghost:W5', ghost: true, degree: 2 })
    expect(refs.edges.map((e) => [e.source, e.target])).toEqual([
      ['paper:a', 'ghost:W5'],
      ['ghost:W5', 'paper:b'],
    ])
    expect(ghostLayer([g], 'citedBy').edges[0]).toMatchObject({
      source: 'ghost:W5',
      target: 'paper:a',
    })
    expect(refs.edges.every((e) => e.status === 'suggested')).toBe(true)
  })
})

describe('fetchRelated', () => {
  const calls: string[] = []
  const fake = async (url: string) => {
    calls.push(url)
    if (url.includes('/works/'))
      return { id: 'https://openalex.org/W1', referenced_works: ['https://openalex.org/W7'] }
    return {
      results: [
        {
          id: 'https://openalex.org/W7',
          doi: 'https://doi.org/10.1/X',
          title: 'Seven',
          publication_year: 2015,
          authorships: [{ author: { display_name: 'Ada Q. Fictional' } }],
          primary_location: { source: { display_name: 'Journal of Tests' } },
          referenced_works: ['https://openalex.org/W2'],
        },
      ],
    }
  }

  it('looks up references in two requests and maps the fields', async () => {
    const [w] = await fetchRelated(fake, 'me@example.test', { doi: '10.1/A' }, 'references')
    expect(w).toEqual({
      openalexId: 'W7',
      doi: '10.1/x',
      title: 'Seven',
      authors: [{ family: 'Fictional', given: 'Ada Q.' }],
      year: 2015,
      venue: 'Journal of Tests',
      references: ['W2'],
    })
    expect(calls[0]).toContain('/works/doi%3Ahttps%3A%2F%2Fdoi.org%2F10.1%2Fa')
    expect(calls[0]).toContain('mailto=me%40example.test')
    expect(calls[1]).toContain('filter=openalex%3AW7')
  })

  it('looks up citing works and omits mailto when no email is set', async () => {
    calls.length = 0
    await fetchRelated(fake, '', { openalexId: 'W1' }, 'citedBy')
    expect(calls[1]).toContain('filter=cites%3AW1')
    expect(calls.join()).not.toContain('mailto')
  })

  it('explains a paper without identifiers', async () => {
    await expect(fetchRelated(fake, '', {}, 'citedBy')).rejects.toThrow('no DOI')
  })
})
