import { describe, expect, it } from 'vitest'
import type { Paper, PaperProjectData } from '../model/types'
import { matchPdf, missingPdfQueue, paperPageUrl } from './missing'

const data = (over: Partial<PaperProjectData> = {}): PaperProjectData => ({
  status: 'to-read',
  rqs: [],
  values: {},
  ...over,
})

const paper = (
  id: string,
  over: Partial<Paper> = {},
  project?: Partial<PaperProjectData>,
): Paper => ({
  id,
  title: `Fictional paper ${id}`,
  authors: [],
  addedAt: '2026-01-01',
  notes: '',
  projects: { p1: data(project) },
  ...over,
})

describe('missingPdfQueue', () => {
  const codes = new Map([['rq-a', 'RQ1']])
  const papers = [
    paper('low', { year: 2024 }),
    paper('inc', {}, { triage: { decision: 'include', decidedAt: 'x' } }),
    paper('high', { doi: '10.0000/H' }, { rqs: [{ rq: 'rq-a', relevance: 'high' }] }),
    paper('med', {}, { rqs: [{ rq: 'rq-a', relevance: 'medium' }] }),
    paper('has', {}, { rqs: [{ rq: 'rq-a', relevance: 'high' }] }),
    paper('out', {}, { status: 'excluded' }),
    paper('gone', {}, { archived: true }),
    paper('other', { projects: {} }),
  ]
  const queue = missingPdfQueue(papers, 'p1', (id) => id === 'has', codes)

  it('puts priority papers first and leaves out ones with a PDF or not in play', () => {
    expect(queue.map((q) => q.id)).toEqual(['high', 'med', 'inc', 'low'])
  })
  it('says why a paper is a priority', () => {
    expect(queue[0]).toMatchObject({ priority: 0, why: 'High relevance to RQ1' })
    expect(queue[2]!.why).toBe('Included in review')
  })
  it('links to the DOI page', () => {
    expect(queue[0]!.page).toBe('https://doi.org/10.0000/h')
  })
})

describe('paperPageUrl', () => {
  it('falls back from DOI to link, arXiv, OpenAlex, then nothing', () => {
    expect(paperPageUrl({ url: 'https://example.org/a' })).toBe('https://example.org/a')
    expect(paperPageUrl({ url: 'javascript:alert(1)', arxivId: '2101.00001' })).toBe(
      'https://arxiv.org/abs/2101.00001',
    )
    expect(paperPageUrl({ openalexId: 'https://openalex.org/W1' })).toBe('https://openalex.org/W1')
    expect(paperPageUrl({})).toBeNull()
  })
})

describe('matchPdf', () => {
  const candidates = [
    {
      id: 'deep',
      title: 'Learning to Sense Spectrum Gaps with Tiny Networks',
      doi: '10.0000/deep',
    },
    { id: 'fpga', title: 'Fast Inference for Radio on Small FPGAs' },
    { id: 'fpga2', title: 'Fast Inference for Radio on Small FPGAs: Extended Version' },
  ]

  it('matches on a DOI found in the PDF', () => {
    expect(
      matchPdf({ title: 'x', doi: 'https://doi.org/10.0000/DEEP', fileName: 'a.pdf' }, candidates),
    ).toEqual({
      paperId: 'deep',
      by: 'doi',
      score: 1,
    })
  })
  it('matches on a near-identical title', () => {
    const m = matchPdf(
      { title: 'Learning to sense spectrum gaps with tiny networks.', fileName: '1-s2.0-S01.pdf' },
      candidates,
    )
    expect(m).toMatchObject({ paperId: 'deep', by: 'title' })
  })
  it('falls back to the file name, including a cut-off one', () => {
    const m = matchPdf(
      { title: 'Microsoft Word - final.docx', fileName: 'Learning_to_Sense_Spectrum_Gaps (1).pdf' },
      candidates,
    )
    expect(m).toMatchObject({ paperId: 'deep', by: 'file name' })
  })
  it('asks when two papers fit equally well', () => {
    expect(
      matchPdf({ title: 'Fast inference for radio on small', fileName: 'x.pdf' }, candidates),
    ).toBeNull()
  })
  it('asks when nothing fits', () => {
    expect(matchPdf({ title: 'Untitled', fileName: 'download.pdf' }, candidates)).toBeNull()
  })
})
