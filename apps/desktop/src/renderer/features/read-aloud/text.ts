/** Longest piece sent to the model at once; Kokoro handles about 500 phoneme tokens per call. */
const MAX = 180
/** The first piece is kept short so speech starts quickly. */
const FIRST = 80

/** Headings after which a paper is references and appendices, not something to listen to. */
const END = /^(references|bibliography|works cited|acknowledg(e)?ments?)$/i

/** One spoken piece, and (for PDFs) the page it starts on. */
export interface Part {
  text: string
  page?: number
}

/**
 * Prose from PDF text items, one array per page starting at `firstPage`: rejoins words broken over
 * lines, collapses whitespace and stops at the references. Each piece knows its page.
 */
export function pdfParts(pages: readonly (readonly string[])[], firstPage = 1): Part[] {
  const texts: string[] = []
  outer: for (const items of pages) {
    const lines: string[] = []
    for (const raw of items) {
      const line = raw.trim()
      if (END.test(line.replace(/^\d+\.?\s*/, ''))) {
        texts.push(join(lines))
        break outer
      }
      if (line) lines.push(line)
    }
    texts.push(join(lines))
  }
  const starts: number[] = []
  let text = ''
  for (const t of texts) {
    starts.push(text.length + (text && t ? 1 : 0))
    text += (text && t ? ' ' : '') + t
  }
  const pageAt = (offset: number) => firstPage + starts.findLastIndex((s) => s <= offset)
  return sentences(text).map((s) => ({ text: s.text, page: pageAt(s.start) }))
}

const join = (lines: string[]) =>
  lines
    .join(' ')
    .replace(/(\w)- (\w)/g, '$1$2') // "exam- ple" → "example"
    .replace(/\s+/g, ' ')
    .trim()

/** Plain text as spoken pieces (no pages). */
export const textParts = (text: string): Part[] =>
  sentences(text.replace(/\s+/g, ' ').trim()).map((s) => ({ text: s.text }))

/**
 * Sentences of at most MAX characters (long ones split at commas, then at spaces), the first at
 * most FIRST, each with its offset in `text`.
 */
export function sentences(text: string): { text: string; start: number }[] {
  const out: { text: string; start: number }[] = []
  // A sentence ends at . ! or ? followed by a space and a capital, digit or opening bracket/quote.
  const ends = [...text.matchAll(/(?<=[.!?])\s+(?=[A-Z0-9("“'[])/g)].map((m) => m.index)
  let from = 0
  for (const end of [...ends, text.length]) {
    let at = from
    for (const piece of fit(text.slice(from, end).trim(), out.length ? MAX : FIRST)) {
      if (!piece) continue
      at = text.indexOf(piece, at)
      out.push({ text: piece, start: at })
      at += piece.length
    }
    from = end
  }
  return out
}

function fit(s: string, max: number): string[] {
  if (s.length <= max) return [s]
  const cut = s.lastIndexOf(', ', max)
  const at = cut > max / 3 ? cut + 1 : s.lastIndexOf(' ', max)
  const i = at > 0 ? at : max
  return [s.slice(0, i).trim(), ...fit(s.slice(i).trim(), MAX)]
}
