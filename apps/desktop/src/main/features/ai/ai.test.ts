import Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it } from 'vitest'
import type { Dimension, Paper } from '@strata/core'
import { extract, summarise } from './claude'
import {
  openDimensions,
  paperBlocks,
  suggestTask,
  SuggestionsSchema,
  toSuggestions,
} from './prompts'

// Everything here is fictional; no request leaves the test (fetch is replaced).
const paper: Paper = {
  id: 'okafor2021lantern',
  title: 'Lantern graphs for tracing citation drift',
  authors: [{ family: 'Okafor', given: 'Ada' }],
  year: 2021,
  abstract: 'We interview twelve archivists about how they trace citations.',
  addedAt: '2026-01-01T00:00:00Z',
  projects: { p1: { status: 'read', rqs: [], values: { setting: [{ value: 'oss' }] } } },
  notes: '',
}
const dims: Dimension[] = [
  {
    id: 'method',
    projectId: 'p1',
    name: 'Methodology',
    type: 'single',
    order: 0,
    options: [
      { id: 'case', label: 'Case study' },
      { id: 'interview', label: 'Interview study' },
    ],
  },
  {
    id: 'setting',
    projectId: 'p1',
    name: 'Setting',
    type: 'single',
    order: 1,
    options: [{ id: 'oss', label: 'Open source' }],
  },
  { id: 'n', projectId: 'p1', name: 'Participants', type: 'number', order: 2, options: [] },
  { id: 'notes', projectId: 'p1', name: 'How', type: 'longtext', order: 3, options: [] },
]

/** A client whose fetch records the request body and answers with `reply`. */
function fakeClient(reply: object) {
  const sent: Record<string, unknown>[] = []
  const c = new Anthropic({
    apiKey: 'test-key-not-real',
    maxRetries: 0,
    fetch: async (_url, init) => {
      sent.push(JSON.parse(String(init?.body)))
      return new Response(JSON.stringify(reply), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    },
  })
  return { c, sent }
}
const message = (text: string, stop = 'end_turn') => ({
  id: 'msg_1',
  type: 'message',
  role: 'assistant',
  model: 'claude-opus-5-5',
  content: [{ type: 'text', text }],
  stop_reason: stop,
  stop_sequence: null,
  usage: { input_tokens: 1, output_tokens: 1 },
})

describe('prompts', () => {
  it('offers only dimensions with no value yet, and never long text', () => {
    expect(openDimensions(paper, 'p1', dims).map((d) => d.id)).toEqual(['method', 'n'])
    expect(suggestTask(openDimensions(paper, 'p1', dims))).toContain(
      '"interview" = Interview study',
    )
  })

  it('sends the PDF first and marks it cacheable, then the metadata', () => {
    const blocks = paperBlocks(paper, Buffer.from('%PDF-1.7'))
    expect(blocks[0]).toMatchObject({ type: 'document', cache_control: { type: 'ephemeral' } })
    expect(blocks[1]).toMatchObject({ type: 'text' })
    expect(paperBlocks(paper, null)).toHaveLength(1)
  })

  it('keeps only suggestions that fit their dimension', () => {
    const out = toSuggestions(
      {
        suggestions: [
          {
            dimensionId: 'method',
            value: 'Interview study',
            quote: 'We interview twelve archivists',
            page: 1,
            reason: 'Interviews.',
          },
          { dimensionId: 'method', value: 'case', quote: 'second pick', page: null, reason: 'x' },
          {
            dimensionId: 'n',
            value: '12',
            quote: 'twelve archivists',
            page: null,
            reason: 'Count.',
          },
          { dimensionId: 'n', value: 'twelve', quote: 'x', page: null, reason: 'x' },
          { dimensionId: 'unknown', value: 'x', quote: 'x', page: null, reason: 'x' },
          { dimensionId: 'method', value: 'survey', quote: 'x', page: null, reason: 'x' },
        ],
      },
      openDimensions(paper, 'p1', dims),
    )
    expect(out).toEqual([
      {
        dimensionId: 'method',
        value: 'interview',
        label: 'Interview study',
        quote: 'We interview twelve archivists',
        page: 1,
        reason: 'Interviews.',
      },
      { dimensionId: 'n', value: 12, label: '12', quote: 'twelve archivists', reason: 'Count.' },
    ])
  })
})

describe('claude calls', () => {
  it('summarises with the server-side fallback on Opus, and returns the text', async () => {
    const { c, sent } = fakeClient(message('A short summary.'))
    const r = await summarise(c, 'claude-opus-5-5', paperBlocks(paper, null), 'Summarise.')
    expect(r).toEqual({ ok: true, value: 'A short summary.' })
    expect(sent[0]).toMatchObject({
      model: 'claude-opus-5-5',
      fallbacks: 'default',
      output_config: { effort: 'low' },
    })
  })

  it('sends no fallback on Haiku and reports a refusal as an error', async () => {
    const { c, sent } = fakeClient(message('', 'refusal'))
    const r = await summarise(c, 'claude-haiku-5-5', paperBlocks(paper, null), 'Summarise.')
    expect(r).toEqual({ ok: false, message: 'Claude declined this request.' })
    expect(sent[0]).not.toHaveProperty('fallbacks')
  })

  it('parses structured suggestions', async () => {
    const body = {
      suggestions: [{ dimensionId: 'n', value: '12', quote: 'twelve', page: null, reason: 'r' }],
    }
    const { c, sent } = fakeClient(message(JSON.stringify(body)))
    const r = await extract(
      c,
      'claude-sonnet-5-5',
      paperBlocks(paper, null),
      'Code it.',
      SuggestionsSchema,
    )
    expect(r).toEqual({ ok: true, value: body })
    expect(sent[0]).toMatchObject({ output_config: { format: { type: 'json_schema' } } })
  })
})
