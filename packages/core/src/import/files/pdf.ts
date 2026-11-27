import { parseAuthors } from './authors'
import { normaliseDoi } from './dedupe'
import type { PaperMeta } from '../net/types'

const SCAN_BYTES = 1_000_000

/** Bytes as a string, one char per byte (PDF structure is ASCII; the encoding of strings is decoded separately). */
function latin1(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; i += 8192)
    out += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return out
}

/** Decodes a PDF literal string: escapes, octal codes and UTF-16BE (byte-order mark). */
function unescape(s: string): string {
  const raw = s.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (_m, c: string) =>
    /^[0-7]/.test(c)
      ? String.fromCharCode(parseInt(c, 8))
      : (({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' } as Record<string, string>)[c] ?? c),
  )
  if (!raw.startsWith('þÿ')) return raw
  let out = ''
  for (let i = 2; i + 1 < raw.length; i += 2)
    out += String.fromCharCode((raw.charCodeAt(i) << 8) | raw.charCodeAt(i + 1))
  return out
}

const field = (text: string, key: string) =>
  new RegExp(`/${key}\\s*\\(((?:\\\\.|[^\\\\)])*)\\)`).exec(text)?.[1]

/**
 * Best-effort metadata of a PDF without a PDF library: the Info dictionary (title, author) and a
 * DOI found in the head or tail of the file (XMP metadata is stored uncompressed). The file name
 * is the title of last resort; the user reviews every item before it is imported.
 */
export function pdfMeta(bytes: Uint8Array, fileName: string): PaperMeta {
  const text =
    latin1(bytes.subarray(0, SCAN_BYTES)) +
    (bytes.length > SCAN_BYTES ? latin1(bytes.subarray(-SCAN_BYTES)) : '')
  const title = field(text, 'Title')
  const author = field(text, 'Author')
  const doi = /\b10\.\d{4,9}\/[^\s"'<>\\()[\]]+/.exec(text)?.[0].replace(/[.,;]+$/, '')
  return {
    title:
      (title && unescape(title).trim()) ||
      fileName
        .replace(/\.pdf$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim() ||
      'Untitled',
    authors: author ? parseAuthors(unescape(author)) : [],
    doi: normaliseDoi(doi),
  }
}
