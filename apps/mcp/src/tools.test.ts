import { mkdtemp, readFile, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openLibrary } from './library'
import { AUTHOR, createServer } from './tools'

// A fictional vault on disk: one project, one choice dimension, one number dimension, two papers.
const manifest = {
  version: 1,
  name: 'Test',
  createdAt: '2026-01-01T00:00:00.000Z',
  projects: [{ id: 'p1', title: 'Lantern review' }],
  researchQuestions: [
    {
      id: 'rq1',
      projectId: 'p1',
      code: 'RQ1',
      text: 'How do people trace citations?',
      kind: 'question',
      order: 0,
    },
  ],
  dimensions: [
    {
      id: 'method',
      projectId: 'p1',
      name: 'Methodology',
      type: 'single',
      order: 0,
      options: [
        { id: 'interview', label: 'Interview study' },
        { id: 'survey', label: 'Survey' },
      ],
    },
    { id: 'n', projectId: 'p1', name: 'Participants', type: 'number', order: 1, options: [] },
  ],
  savedViews: [],
  searchLogs: [],
  settings: {},
}
const paper = (title: string, values = {}) =>
  `---\n${JSON.stringify({ title, authors: [{ family: 'Okafor' }], year: 2021, abstract: 'We interview twelve archivists.', addedAt: '2026-01-01T00:00:00Z', projects: { p1: { status: 'read', rqs: [{ rq: 'rq1', relevance: 'high' }], values } } })}\n---\n\nMy own note.\n`

/** A one-page PDF with the text "Hello lantern" (pdf.js rebuilds the missing cross-reference table). */
const PDF = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length 44 >> stream
BT /F1 18 Tf 20 60 Td (Hello lantern) Tj ET
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
trailer << /Root 1 0 R >>
%%EOF`

let dir: string
let client: Client
const call = async (name: string, args: Record<string, unknown> = {}) => {
  const r = (await client.callTool({ name, arguments: args })) as {
    content: { text: string }[]
    isError?: boolean
  }
  return { text: r.content[0]!.text, error: Boolean(r.isError) }
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'strata-mcp-'))
  await mkdir(join(dir, 'papers'))
  await mkdir(join(dir, 'attachments'))
  await writeFile(join(dir, 'strata.json'), JSON.stringify(manifest))
  await writeFile(join(dir, 'papers', 'okafor2021lantern.md'), paper('Lantern graphs'))
  await writeFile(
    join(dir, 'papers', 'okafor2022coded.md'),
    paper('Already coded', {
      method: [{ value: 'survey' }],
      n: [{ value: 40 }],
    }),
  )
  await writeFile(join(dir, 'attachments', 'okafor2021lantern.pdf'), PDF)
  const server = createServer(await openLibrary(dir))
  const [a, b] = InMemoryTransport.createLinkedPair()
  client = new Client({ name: 'test', version: '0' })
  await Promise.all([server.connect(a), client.connect(b)])
})
afterEach(async () => {
  await client.close()
  await rm(dir, { recursive: true, force: true })
})

describe('strata connector', () => {
  it('describes the project with option ids', async () => {
    const { text } = await call('strata_overview')
    expect(text).toContain('Project p1: Lantern review')
    expect(text).toContain('interview = Interview study')
  })

  it('lists papers still uncoded on a dimension', async () => {
    const { text } = await call('list_papers', { projectId: 'p1', uncodedDimension: 'method' })
    expect(text).toContain('okafor2021lantern')
    expect(text).not.toContain('okafor2022coded')
  })

  it('shows a paper with its notes and PDF page count', async () => {
    const { text } = await call('get_paper', { paperId: 'okafor2021lantern' })
    expect(text).toContain('My own note.')
    expect(text).toContain('PDF: 1 pages')
    expect(text).toContain('Methodology: (not coded)')
  })

  it('reads PDF text', async () => {
    const { text } = await call('read_paper_pdf', { paperId: 'okafor2021lantern' })
    expect(text).toContain('Hello lantern')
    expect(text).toContain('End of document')
  })

  it('saves a summary apart from the notes', async () => {
    await call('save_summary', {
      paperId: 'okafor2021lantern',
      summary: 'Twelve archivists were interviewed.',
    })
    const file = await readFile(join(dir, 'papers', 'okafor2021lantern.md'), 'utf8')
    expect(file).toContain('Twelve archivists were interviewed.')
    expect(file).toContain(AUTHOR)
    expect(file.trim().endsWith('My own note.')).toBe(true)
  })

  it('stores only valid suggestions and never sets values', async () => {
    const { text } = await call('suggest_values', {
      paperId: 'okafor2021lantern',
      projectId: 'p1',
      suggestions: [
        {
          dimensionId: 'method',
          value: 'interview',
          quote: 'We interview twelve archivists.',
          reason: 'Interviews.',
        },
        { dimensionId: 'n', value: 'twelve', quote: 'twelve archivists', reason: 'Not a number.' },
      ],
    })
    expect(text).toContain('Stored 1 suggestion(s)')
    const back = await call('get_paper', { paperId: 'okafor2021lantern' })
    expect(back.text).toContain('Methodology: (not coded)')
    expect(back.text).toContain('Suggestions waiting for the user\n- Methodology: Interview study')
  })

  it('reports unknown papers as errors', async () => {
    expect((await call('get_paper', { paperId: 'nope' })).error).toBe(true)
  })
})
