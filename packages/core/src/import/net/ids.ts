export type Identifier =
  { kind: 'doi'; id: string } | { kind: 'arxiv'; id: string } | { kind: 'openalex'; id: string }

const DOI = /\b(10\.\d{4,9}\/[^\s"<>]+)/i
const ARXIV_URL =
  /arxiv\.org\/(?:abs|pdf)\/([a-z-]+(?:\.[A-Z]{2})?\/\d{7}|\d{4}\.\d{4,5})(?:v\d+)?/i
const ARXIV_BARE = /^(?:arxiv:)?([a-z-]+\/\d{7}|\d{4}\.\d{4,5})(?:v\d+)?$/i
const OPENALEX = /^(?:https?:\/\/openalex\.org\/)?(W\d+)$/i

/** Recognises a DOI, arXiv id/URL or OpenAlex work id/URL in pasted text; null when it is none of them. */
export function parseIdentifier(input: string): Identifier | null {
  const text = input.trim()
  const arxivUrl = ARXIV_URL.exec(text)
  if (arxivUrl) return { kind: 'arxiv', id: arxivUrl[1]! }
  const doi = DOI.exec(text)
  if (doi) return { kind: 'doi', id: doi[1]!.replace(/[.,;)]+$/, '').toLowerCase() }
  const arxiv = ARXIV_BARE.exec(text)
  if (arxiv) return { kind: 'arxiv', id: arxiv[1]! }
  const oa = OPENALEX.exec(text)
  if (oa) return { kind: 'openalex', id: oa[1]!.toUpperCase() }
  return null
}
