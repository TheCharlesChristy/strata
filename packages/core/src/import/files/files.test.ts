import { describe, expect, it } from 'vitest'
import { History } from '../../history'
import type { Paper } from '../../model/types'
import { openTestVault, samplePaper } from '../../testing/fixture'
import { applyImport } from './apply'
import { parseAuthors } from './authors'
import { bibliography, formatReferences, parseReferences } from './csl'
import { findDuplicate, mergeMeta } from './dedupe'
import { pdfMeta } from './pdf'
import { planImport } from './plan'
import { suggestRqs } from './suggest'
import type { ImportRef } from './types'

const BIB = `
@article{ok21, title={Graph {Small} Worlds}, author={Okafor, Ada and Lind, Bo}, year={2021},
  journal={Journal of Fictional Graphs}, doi={10.0000/X.1}, keywords={graphs, Topics}}
@book{nameless, author={Nobody, N}, year={2000}}
`
const RIS = `TY  - JOUR
TI  - Scaling graph tools
AU  - Lind, Bo
PY  - 2020
DO  - 10.0000/r1
KW  - perf
ER  -
`
const CSL = JSON.stringify([
  {
    id: 'a',
    type: 'article-journal',
    title: 'CSL title',
    author: [{ family: 'Vega' }],
    issued: { 'date-parts': [[2019]] },
  },
])

const ref = (over: Partial<ImportRef['meta']> = {}, tags: string[] = []): ImportRef => ({
  meta: { ...samplePaper(), ...over },
  tags,
})
const asPaper = (over: Partial<Paper> = {}): Paper => ({
  ...samplePaper(),
  id: 'okafor2021graph',
  addedAt: '2026-01-01',
  projects: { p1: { status: 'reading', rqs: [{ rq: 'rq1', relevance: 'high' }], values: {} } },
  notes: 'my notes',
  ...over,
})

describe('parseReferences', () => {
  it('reads BibTeX, dropping entries without a title', async () => {
    const { refs, skipped } = await parseReferences(BIB)
    expect(skipped).toBe(1)
    expect(refs[0]!.meta).toMatchObject({
      title: 'Graph Small Worlds',
      year: 2021,
      doi: '10.0000/x.1',
      venue: 'Journal of Fictional Graphs',
    })
    expect(refs[0]!.meta.authors).toEqual([
      { family: 'Okafor', given: 'Ada' },
      { family: 'Lind', given: 'Bo' },
    ])
    expect(refs[0]!.tags).toEqual(['graphs', 'Topics'])
  })
  it('reads RIS and CSL-JSON', async () => {
    expect((await parseReferences(RIS)).refs[0]!.meta).toMatchObject({
      title: 'Scaling graph tools',
      year: 2020,
    })
    expect((await parseReferences(CSL)).refs[0]!.meta.authors).toEqual([{ family: 'Vega' }])
  })
  it('rejects other text', async () => {
    await expect(parseReferences('just words')).rejects.toThrow()
  })
})

describe('duplicates', () => {
  it('matches by identifier, arXiv DOI and similar title', () => {
    const lib = [asPaper()]
    expect(
      findDuplicate(ref({ title: 'x', doi: 'https://doi.org/10.0000/EXAMPLE.1' }).meta, lib)
        ?.reason,
    ).toBe('Same DOI')
    expect(
      findDuplicate(ref({ title: 'x', doi: undefined, arxivId: '2101.1' }).meta, [
        asPaper({ doi: '10.48550/arXiv.2101.1v2' }),
      ])?.reason,
    ).toBe('Same arXiv id')
    expect(
      findDuplicate(
        ref({ doi: undefined, title: 'The graph of small worlds.', year: 2022 }).meta,
        lib,
      )?.reason,
    ).toBe('Similar title and year')
    expect(
      findDuplicate(
        ref({ doi: undefined, title: 'The graph of small worlds', year: 2015 }).meta,
        lib,
      ),
    ).toBeNull()
    expect(
      findDuplicate(ref({ doi: undefined, title: 'Something else entirely' }).meta, lib),
    ).toBeNull()
  })
  it('prefers published metadata over a preprint and keeps notes and edges', () => {
    const preprint = asPaper({
      venue: 'arXiv',
      doi: undefined,
      arxivId: '2101.1',
      type: 'preprint',
      year: 2020,
    })
    const merged = mergeMeta(
      preprint,
      ref({ venue: 'Journal of Fictional Graphs', doi: '10.0000/j.1', year: 2021 }).meta,
    )
    expect(merged).toMatchObject({
      venue: 'Journal of Fictional Graphs',
      doi: '10.0000/j.1',
      year: 2021,
      arxivId: '2101.1',
      id: 'okafor2021graph',
      notes: 'my notes',
    })
    expect(merged.projects.p1!.rqs).toHaveLength(1)
    const kept = mergeMeta(
      asPaper({ venue: 'Journal of Fictional Graphs' }),
      ref({ venue: 'arXiv', doi: undefined, abstract: 'filled' }).meta,
    )
    expect(kept).toMatchObject({
      venue: 'Journal of Fictional Graphs',
      abstract: 'We study how researchers navigate dense citation graphs.',
    })
  })
})

describe('planImport', () => {
  it('flags library duplicates and folds duplicates inside the batch', () => {
    const batch = [
      ref({ title: 'Alpha', doi: '10.0000/a' }, ['one']),
      ref({ title: 'Alpha (preprint)', doi: '10.0000/A', abstract: 'late abstract' }, ['two']),
      ref({ title: 'Existing', doi: '10.0000/example.1' }),
    ]
    const plan = planImport(batch, [asPaper()])
    expect(plan.folded).toBe(1)
    expect(plan.items).toHaveLength(2)
    expect(plan.items[0]!.ref).toMatchObject({
      tags: ['one', 'two'],
      meta: { abstract: 'We study how researchers navigate dense citation graphs.' },
    })
    expect(plan.items[1]!.match).toMatchObject({ paperId: 'okafor2021graph', reason: 'Same DOI' })
  })
})

describe('suggestRqs', () => {
  it('suggests questions sharing keywords and says why', async () => {
    const { vault } = await openTestVault()
    const rqs = vault.manifest.researchQuestions
    const s = suggestRqs(
      ref({ title: 'Graphs at scale', abstract: 'How graphs are used in practice' }),
      rqs,
    )
    expect(s).toHaveLength(1)
    expect(s[0]).toMatchObject({ rqCode: 'RQ1' })
    expect(s[0]!.reason).toContain('"graph"')
    expect(suggestRqs(ref({ title: 'Unrelated', abstract: 'nothing here' }), rqs)).toEqual([])
  })
})

describe('applyImport', () => {
  it('adds to the inbox, applies tags, merges, and undoes as one step', async () => {
    const { vault } = await openTestVault()
    const history = new History()
    const existing = (await vault.read('paper', 'x')) ?? null
    expect(existing).toBeNull()
    const first = await applyImport(vault, history, 'p1', [
      { ref: ref({ abstract: 'How graphs are used' }, ['Visualisation', 'odd tag']) },
      { ref: ref({ title: 'Another one', doi: undefined }) },
    ])
    expect(first).toMatchObject({ added: 2, merged: 0 })
    const a = (await vault.read('paper', first.ids[0]!))!
    expect(a.projects.p1).toMatchObject({
      status: 'to-read',
      rqs: [],
      values: { tags: [{ value: 'viz' }] },
    })
    expect(a.notes).toBe('Imported tags: odd tag')
    expect(first.suggestions.map((s) => s.paperId)).toContain(first.ids[0])

    const merged = await applyImport(vault, history, 'p1', [
      { ref: ref({ venue: 'New Venue' }), mergeInto: first.ids[0] },
    ])
    expect(merged).toMatchObject({ added: 0, merged: 1, ids: [first.ids[0]] })
    expect((await vault.read('paper', first.ids[0]!))!.venue).toBe('New Venue')

    await history.undo()
    expect((await vault.read('paper', first.ids[0]!))!.venue).toBeUndefined()
    await history.undo()
    expect(await vault.ids('paper')).toEqual([])
  })
  it('is fine with the same paper twice in a batch and unique citekeys', async () => {
    const { vault } = await openTestVault()
    const res = await applyImport(vault, new History(), 'p1', [
      { ref: ref() },
      { ref: ref({ doi: undefined, abstract: undefined }) },
    ])
    expect(new Set(res.ids).size).toBe(2)
  })
})

describe('pdfMeta', () => {
  it('reads Info title/author and a DOI, with the file name as fallback', () => {
    const enc = (s: string) => new TextEncoder().encode(s)
    const m = pdfMeta(
      enc(
        '%PDF-1.4 /Title (A \\(fictional\\) paper) /Author (Ada Okafor; Bo Lind) <prism:doi>10.0000/ab.12</prism:doi>',
      ),
      'x.pdf',
    )
    expect(m).toMatchObject({ title: 'A (fictional) paper', doi: '10.0000/ab.12' })
    expect(m.authors).toHaveLength(2)
    expect(pdfMeta(enc('%PDF'), 'my_cool-paper.pdf').title).toBe('my cool paper')
  })
})

describe('parseAuthors', () => {
  it('handles the common spellings', () => {
    expect(parseAuthors('Okafor, Ada; Lind, Bo')).toHaveLength(2)
    expect(parseAuthors('Ada Okafor, Bo Lind')).toEqual([
      { family: 'Okafor', given: 'Ada' },
      { family: 'Lind', given: 'Bo' },
    ])
    expect(parseAuthors('Okafor, Ada')).toEqual([{ family: 'Okafor', given: 'Ada' }])
  })
})

describe('bibliography', () => {
  it('writes BibTeX and CSL-JSON keyed by citekey', async () => {
    const { bib, json } = await bibliography([asPaper()])
    expect(bib).toContain('@article{okafor2021graph,')
    expect(bib).toContain('doi = {10.0000/example.1}')
    expect(JSON.parse(json)[0]).toMatchObject({
      id: 'okafor2021graph',
      title: 'The Graph of Small Worlds',
    })
  })
})

describe('formatReferences', () => {
  const paper = {
    id: 'doe2020',
    title: 'Graphs of ideas',
    authors: [
      { family: 'Doe', given: 'Jane Q' },
      { family: 'Roe', given: 'Rick' },
    ],
    year: 2020,
    venue: 'Journal of Tests',
    doi: '10.1/x',
  } as Paper

  it('formats each style', async () => {
    expect(await formatReferences([paper], 'apa')).toBe(
      'Doe, J. Q., & Roe, R. (2020). Graphs of ideas. Journal of Tests. https://doi.org/10.1/x',
    )
    expect(await formatReferences([paper], 'harvard')).toContain(
      "Doe, J.Q. and Roe, R. (2020) 'Graphs of ideas'",
    )
    expect(await formatReferences([paper], 'vancouver')).toContain(
      'Doe JQ, Roe R. Graphs of ideas.',
    )
    expect(await formatReferences([paper], 'bibtex')).toContain('doe2020')
  })
})
