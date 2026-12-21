import { describe, expect, it } from 'vitest'
import {
  arxivFeed,
  arxivMissing,
  crossrefWork,
  fakeEnv,
  openalexList,
  openalexWork,
  unpaywall,
} from '../../testing/netFixtures'
import { createHttp } from './http'
import { parseIdentifier } from './ids'
import { createNetImporter } from './importer'

const offline = Object.assign(new TypeError('fetch failed'), {})
const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' })
const pdf = new TextEncoder().encode('%PDF-1.7 fictional')

describe('parseIdentifier', () => {
  it.each([
    ['10.9999/Tidal.2021.1', { kind: 'doi', id: '10.9999/tidal.2021.1' }],
    ['https://doi.org/10.9999/tidal.2021.1.', { kind: 'doi', id: '10.9999/tidal.2021.1' }],
    ['arXiv:2101.00001v2', { kind: 'arxiv', id: '2101.00001' }],
    ['https://arxiv.org/pdf/2101.00001v3', { kind: 'arxiv', id: '2101.00001' }],
    ['hep-th/9901001', { kind: 'arxiv', id: 'hep-th/9901001' }],
    ['https://openalex.org/w100', { kind: 'openalex', id: 'W100' }],
  ])('%s', (input, expected) => expect(parseIdentifier(input)).toEqual(expected))

  it('rejects text that is no identifier', () => expect(parseIdentifier('hello world')).toBeNull())
})

describe('http', () => {
  it('spaces requests to one host, caches, and types failures', async () => {
    const { env, calls, elapsed } = fakeEnv({
      'a.test/ok': { body: '{"x":1}' },
      'a.test/slow': timeout,
      'b.test': offline,
      'a.test/busy': { status: 429 },
    })
    const http = createHttp(env, { intervalMs: () => 1000 })
    await http.get('https://a.test/ok?1')
    await http.get('https://a.test/ok?2')
    expect(elapsed()).toBe(1000)
    expect(await http.getJson('https://a.test/ok?1')).toEqual({ ok: true, value: { x: 1 } })
    expect(calls).toHaveLength(2)
    expect(await http.get('https://a.test/slow')).toMatchObject({ error: { kind: 'timeout' } })
    expect(await http.get('https://b.test/x')).toMatchObject({ error: { kind: 'offline' } })
    expect(await http.get('https://a.test/busy')).toMatchObject({ error: { kind: 'rate-limited' } })
    expect(await http.get('https://a.test/missing')).toMatchObject({ error: { kind: 'not-found' } })
  })
})

describe('resolve', () => {
  const routes = {
    'api.crossref.org': { body: crossrefWork },
    'api.openalex.org/works/doi:10.9999/tidal.2021.1': { body: openalexWork },
  }

  it('DOI: Crossref metadata enriched by OpenAlex ids and abstract', async () => {
    const { env, calls } = fakeEnv(routes)
    const res = await createNetImporter(env, () => 'me@example.org').resolve(
      'https://doi.org/10.9999/tidal.2021.1',
    )
    expect(res).toMatchObject({
      ok: true,
      value: {
        title: 'Tidal Memory in Coastal Wetlands',
        year: 2021,
        doi: '10.9999/tidal.2021.1',
        openalexId: 'W100',
        venue: 'Journal of Imaginary Ecology',
        abstract: 'Wetlands remember tides.',
      },
    })
    expect(calls[0]).toContain('mailto=me%40example.org')
  })

  it('DOI: still succeeds when OpenAlex is unreachable', async () => {
    const { env } = fakeEnv({
      'api.crossref.org': { body: crossrefWork },
      'api.openalex.org': offline,
    })
    const res = await createNetImporter(env, () => '').resolve('10.9999/tidal.2021.1')
    expect(res).toMatchObject({ ok: true, value: { title: 'Tidal Memory in Coastal Wetlands' } })
  })

  it('DOI unknown to Crossref falls back to OpenAlex', async () => {
    const { env } = fakeEnv({
      'api.crossref.org': { status: 404 },
      'api.openalex.org': { body: openalexWork },
    })
    expect(await createNetImporter(env, () => '').resolve('10.9999/tidal.2021.1')).toMatchObject({
      ok: true,
      value: { openalexId: 'W100' },
    })
  })

  it('arXiv id: parses the Atom feed', async () => {
    const { env } = fakeEnv({ 'export.arxiv.org': { body: arxivFeed } })
    const res = await createNetImporter(env, () => '').resolve('https://arxiv.org/abs/2101.00001v2')
    expect(res).toMatchObject({
      ok: true,
      value: {
        title: 'Sparse Graphs of Imaginary Things',
        arxivId: '2101.00001',
        year: 2021,
        abstract: 'We study & sketch sparse graphs.',
        authors: [
          { family: 'Quill', given: 'Lena' },
          { family: 'Reed', given: 'Tomas' },
        ],
      },
    })
  })

  it('reports unknown arXiv ids, junk input and being offline as typed errors', async () => {
    const arxiv = createNetImporter(
      fakeEnv({ 'export.arxiv.org': { body: arxivMissing } }).env,
      () => '',
    )
    expect(await arxiv.resolve('2101.99999')).toMatchObject({ error: { kind: 'not-found' } })
    expect(await arxiv.resolve('nonsense')).toMatchObject({ error: { kind: 'invalid' } })
    const down = createNetImporter(fakeEnv({ 'api.': offline }).env, () => '')
    expect(await down.resolve('10.9999/x')).toMatchObject({ error: { kind: 'offline' } })
  })
})

describe('related works', () => {
  it('references() lists the cited works; citedBy() queries the cites filter', async () => {
    const { env, calls } = fakeEnv({
      'filter=': { body: openalexList },
      'select=referenced_works': { body: openalexWork },
      'W100?select=id': { body: openalexWork },
    })
    const net = createNetImporter(env, () => '')
    const refs = await net.references('W100')
    expect(refs).toMatchObject({
      ok: true,
      value: [
        {
          openalexId: 'W200',
          title: 'Marsh Accretion Revisited',
          year: 2019,
          doi: '10.9999/marsh.2019.7',
          authors: [{ family: 'Varga', given: 'Ines' }],
        },
      ],
    })
    expect(calls.some((c) => c.includes('filter=openalex:W200|W999'))).toBe(true)
    await net.citedBy('W100')
    expect(calls.at(-1)).toContain('filter=cites:W100')
  })
})

describe('pdf', () => {
  const doi = { doi: '10.9999/tidal.2021.1' }

  it('arXiv papers need no email', async () => {
    const net = createNetImporter(fakeEnv({}).env, () => '')
    expect(await net.findPdf({ arxivId: '2101.00001' })).toEqual({
      ok: true,
      value: { url: 'https://arxiv.org/pdf/2101.00001', source: 'arxiv' },
    })
  })

  it('asks for the contact email when it is missing and email-free sources found nothing', async () => {
    const { env, calls } = fakeEnv({})
    expect(await createNetImporter(env, () => '').findPdf(doi)).toMatchObject({
      error: { kind: 'needs-email' },
    })
    expect(calls.some((c) => /unpaywall|openalex/.test(c))).toBe(false)
  })

  it('collects every copy, best first, from all sources', async () => {
    const { env } = fakeEnv({
      'api.unpaywall.org': {
        body: {
          best_oa_location: { url_for_pdf: 'https://oa.example.org/up.pdf' },
          oa_locations: [
            { url_for_pdf: 'https://oa.example.org/up.pdf' },
            { url_for_pdf: 'https://repo.example.org/accepted.pdf' },
          ],
        },
      },
      'api.openalex.org': {
        body: {
          id: 'W1',
          locations: [{ pdf_url: null }, { pdf_url: 'https://uni.example.org/x.pdf' }],
        },
      },
      'api.semanticscholar.org': {
        body: {
          openAccessPdf: { url: 'https://s2.example.org/y.pdf' },
          externalIds: { ArXiv: '2101.00009' },
        },
      },
    })
    const res = await createNetImporter(env, () => 'me@example.org').findPdfs(doi)
    expect(res.ok && res.value.map((s) => `${s.source} ${s.url}`)).toEqual([
      'unpaywall https://oa.example.org/up.pdf',
      'unpaywall https://repo.example.org/accepted.pdf',
      'openalex https://uni.example.org/x.pdf',
      'semanticscholar https://s2.example.org/y.pdf',
      'arxiv https://arxiv.org/pdf/2101.00009',
    ])
  })

  it('finds an arXiv preprint by its title', async () => {
    const feed = `<feed><entry><id>http://arxiv.org/abs/2202.00002v3</id>
      <title>Tidal Patterns in
        Fictional Harbours</title></entry></feed>`
    const { env, calls } = fakeEnv({ 'export.arxiv.org': { body: feed } })
    const res = await createNetImporter(env, () => 'me@example.org').findPdfs({
      title: 'Tidal patterns in fictional harbours',
    })
    expect(res).toMatchObject({
      ok: true,
      value: [{ source: 'arxiv-title', url: 'https://arxiv.org/pdf/2202.00002' }],
    })
    expect(calls.at(-1)).toContain('search_query=ti:tidal+AND+ti:patterns')

    const other = fakeEnv({ 'export.arxiv.org': { body: feed.replace('Tidal', 'Lunar') } })
    expect(
      await createNetImporter(other.env, () => 'me@example.org').findPdfs({
        title: 'Tidal patterns in fictional harbours',
      }),
    ).toMatchObject({ error: { kind: 'no-open-access' } })
  })

  it('skips links that lead to a login page and downloads the next one', async () => {
    const { env } = fakeEnv({
      'wall.example.org': { body: '<html>Sign in</html>' },
      'oa.example.org': { body: pdf },
    })
    const res = await createNetImporter(env, () => '').downloadFirstPdf(
      [
        { url: 'https://wall.example.org/a.pdf', source: 'openalex' },
        { url: 'https://oa.example.org/a.pdf', source: 'unpaywall' },
      ],
      () => {},
    )
    expect(res).toMatchObject({ ok: true, value: { source: { source: 'unpaywall' } } })
  })

  it('prefers Unpaywall, then OpenAlex best_oa_location, then reports none', async () => {
    const up = fakeEnv({ 'api.unpaywall.org': { body: unpaywall } })
    expect(await createNetImporter(up.env, () => 'me@example.org').findPdf(doi)).toMatchObject({
      value: { source: 'unpaywall', url: 'https://oa.example.org/up.pdf' },
    })
    expect(up.calls[0]).toContain('email=me%40example.org')

    const oa = fakeEnv({
      'api.unpaywall.org': { status: 404 },
      'api.openalex.org': { body: openalexWork },
    })
    expect(await createNetImporter(oa.env, () => 'me@example.org').findPdf(doi)).toMatchObject({
      value: { source: 'openalex', url: 'https://oa.example.org/tidal.pdf' },
    })

    const none = fakeEnv({
      'api.unpaywall.org': { status: 404 },
      'api.openalex.org': { status: 404 },
    })
    expect(await createNetImporter(none.env, () => 'me@example.org').findPdf(doi)).toMatchObject({
      error: { kind: 'no-open-access' },
    })
  })

  it('downloads with progress and rejects non-PDF bodies', async () => {
    const good = fakeEnv({
      'oa.example.org': { body: pdf, headers: { 'content-length': String(pdf.length) } },
    })
    const seen: [number, number | null][] = []
    const res = await createNetImporter(good.env, () => '').downloadPdf(
      'https://oa.example.org/a.pdf',
      (r, t) => seen.push([r, t]),
    )
    expect(res).toMatchObject({ ok: true })
    expect(seen).toEqual([[pdf.length, pdf.length]])

    const html = fakeEnv({ 'oa.example.org': { body: '<html>login</html>' } })
    expect(
      await createNetImporter(html.env, () => '').downloadPdf(
        'https://oa.example.org/a.pdf',
        () => {},
      ),
    ).toMatchObject({ error: { kind: 'invalid' } })
  })
})

describe('enrich', () => {
  it('adds ids and abstract, and links citations among library papers only', async () => {
    const { env } = fakeEnv({ 'works/doi:10.9999/tidal.2021.1': { body: openalexWork } })
    const tidal = { id: 'alder2021tidal', doi: '10.9999/tidal.2021.1' }
    const marsh = { id: 'varga2019marsh', openalexId: 'W200' }
    const res = await createNetImporter(env, () => '').enrich([tidal], [tidal, marsh])
    expect(res).toEqual({
      ok: true,
      value: {
        alder2021tidal: {
          openalexId: 'W100',
          abstract: 'Wetlands remember tides',
          cites: ['varga2019marsh'],
        },
      },
    })
  })

  it('omits papers that need no change and stops on transient errors', async () => {
    const done = {
      id: 'a',
      openalexId: 'W100',
      doi: '10.9999/tidal.2021.1',
      abstract: 'x',
      cites: [],
    }
    const same = fakeEnv({ 'works/W100': { body: { ...openalexWork, referenced_works: [] } } })
    expect(await createNetImporter(same.env, () => '').enrich([done], [done])).toEqual({
      ok: true,
      value: {},
    })
    const down = fakeEnv({ 'api.': offline })
    expect(await createNetImporter(down.env, () => '').enrich([done], [done])).toMatchObject({
      error: { kind: 'offline' },
    })
  })
})
