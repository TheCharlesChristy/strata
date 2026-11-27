/** Recorded-style responses for tests. Fictional papers and people only. */
import type { NetEnv, NetResponse } from '../import/net/types'

export const crossrefWork = {
  message: {
    title: ['Tidal Memory in <i>Coastal</i> Wetlands'],
    author: [
      { family: 'Alder', given: 'Mira' },
      { family: 'Okafor', given: 'Jon' },
    ],
    issued: { 'date-parts': [[2021, 5]] },
    'container-title': ['Journal of Imaginary Ecology'],
    type: 'journal-article',
    DOI: '10.9999/TIDAL.2021.1',
    URL: 'https://doi.org/10.9999/tidal.2021.1',
    abstract: '<jats:p>Abstract Wetlands remember tides.</jats:p>',
  },
}

export const openalexWork = {
  id: 'https://openalex.org/W100',
  doi: 'https://doi.org/10.9999/tidal.2021.1',
  title: 'Tidal Memory in Coastal Wetlands',
  publication_year: 2021,
  type: 'article',
  authorships: [{ author: { display_name: 'Mira Alder' } }],
  primary_location: { source: { display_name: 'Journal of Imaginary Ecology' } },
  best_oa_location: { pdf_url: 'https://oa.example.org/tidal.pdf' },
  abstract_inverted_index: { Wetlands: [0], remember: [1], tides: [2] },
  referenced_works: ['https://openalex.org/W200', 'https://openalex.org/W999'],
}

export const openalexList = {
  results: [
    {
      id: 'https://openalex.org/W200',
      doi: 'https://doi.org/10.9999/marsh.2019.7',
      title: 'Marsh Accretion Revisited',
      publication_year: 2019,
      authorships: [{ author: { display_name: 'Ines Varga' } }],
      primary_location: null,
    },
  ],
}

export const arxivFeed = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom" xmlns:arxiv="http://arxiv.org/schemas/atom">
  <entry>
    <id>http://arxiv.org/abs/2101.00001v2</id>
    <published>2021-01-01T00:00:00Z</published>
    <title>Sparse Graphs of
      Imaginary Things</title>
    <summary>  We study &amp; sketch sparse graphs.  </summary>
    <author><name>Lena Quill</name></author>
    <author><name>Tomas Reed</name></author>
  </entry>
</feed>`

export const arxivMissing = `<feed><entry><title>Error</title><summary>incorrect id format</summary></entry></feed>`

export const unpaywall = { best_oa_location: { url_for_pdf: 'https://oa.example.org/up.pdf' } }

type Reply =
  { status?: number; body?: string | object | Uint8Array; headers?: Record<string, string> } | Error

/** A fetch fake: first route whose key is contained in the URL answers; records every URL. */
export function fakeEnv(routes: Record<string, Reply>) {
  const calls: string[] = []
  let clock = 0
  const env: NetEnv = {
    now: () => clock,
    sleep: async (ms) => void (clock += ms),
    async fetch(url) {
      calls.push(url)
      const key = Object.keys(routes).find((k) => url.includes(k))
      const reply = key ? routes[key]! : { status: 404 }
      if (reply instanceof Error) throw reply
      const { status = 200, body = '', headers = {} } = reply
      const bytes =
        body instanceof Uint8Array
          ? body
          : new TextEncoder().encode(typeof body === 'string' ? body : JSON.stringify(body))
      let sent = false
      const res: NetResponse = {
        ok: status >= 200 && status < 300,
        status,
        headers: { get: (n) => headers[n.toLowerCase()] ?? null },
        text: async () => new TextDecoder().decode(bytes),
        body: {
          getReader: () => ({
            read: async () => {
              if (sent) return { done: true }
              sent = true
              return { done: false, value: bytes }
            },
          }),
        },
      }
      return res
    },
  }
  return { env, calls, elapsed: () => clock }
}
