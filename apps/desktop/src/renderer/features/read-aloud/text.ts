/** Longest piece sent to the model at once; Kokoro handles about 500 phoneme tokens per call. */
const MAX = 300
/** The first piece is kept short so speech starts quickly. */
const FIRST = 120

/** Headings after which a paper is references and appendices, not something to listen to. */
const END = /^(references|bibliography|works cited|acknowledg(e)?ments?)$/i

/**
 * Prose from PDF text items (one array per page): rejoins words broken over lines, collapses
 * whitespace, and stops at the references.
 */
export function pdfProse(pages: readonly (readonly string[])[]): string {
  const lines: string[] = []
  for (const items of pages) {
    for (const raw of items) {
      const line = raw.trim()
      if (END.test(line.replace(/^\d+\.?\s*/, ''))) return join(lines)
      if (line) lines.push(line)
    }
  }
  return join(lines)
}

const join = (lines: string[]) =>
  lines
    .join(' ')
    .replace(/(\w)- (\w)/g, '$1$2') // "exam- ple" → "example"
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Sentences of at most MAX characters (long ones split at commas, then at spaces); the first is at
 * most FIRST characters.
 */
export function sentences(text: string): string[] {
  const out: string[] = []
  // A sentence ends at . ! or ? followed by a space and a capital, digit or opening bracket/quote.
  for (const s of text.split(/(?<=[.!?])\s+(?=[A-Z0-9("“'[])/)) {
    const t = s.trim()
    if (t) out.push(...fit(t, out.length ? MAX : FIRST))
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
