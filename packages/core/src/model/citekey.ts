import type { Author } from './types'
import { ascii, uniqueId } from './slug'

export const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'on',
  'of',
  'in',
  'for',
  'to',
  'and',
  'or',
  'with',
  'by',
  'at',
  'from',
  'is',
  'are',
  'as',
  'its',
  'into',
  'towards',
  'toward',
  'using',
  'via',
  'how',
  'what',
  'why',
])

const alnum = (s: string) => ascii(s).replace(/[^a-z0-9]/g, '')

/**
 * First-author surname + year + first significant title word, e.g. `okafor2021graph`.
 * Generated once when a paper is created and never recomputed; `taken` (every citekey in
 * the vault, archived ones included) decides the a/b/c suffix on collision.
 */
export function makeCitekey(
  paper: { authors: Author[]; year?: number; title: string },
  taken: ReadonlySet<string>,
): string {
  const surname = alnum(paper.authors[0]?.family ?? '') || 'anon'
  const words = ascii(paper.title).match(/[a-z0-9]+/g) ?? []
  const word = words.find((w) => !STOPWORDS.has(w) && w.length > 1) ?? words[0] ?? ''
  return uniqueId(`${surname}${paper.year ?? 'nd'}${word}`, taken)
}
