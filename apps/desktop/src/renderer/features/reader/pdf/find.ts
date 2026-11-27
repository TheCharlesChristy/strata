import type { PDFDocumentProxy } from 'pdfjs-dist'

/** One occurrence of the query: `item` indexes the text items of the page (as in the text layer). */
export interface Hit {
  page: number
  item: number
}

/** Case-insensitive occurrences inside single text items; `pages[i]` holds the items of page i+1. */
export function findHits(pages: readonly (readonly string[])[], query: string): Hit[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits: Hit[] = []
  pages.forEach((items, p) =>
    items.forEach((text, item) => {
      const s = text.toLowerCase()
      for (let at = s.indexOf(q); at >= 0; at = s.indexOf(q, at + q.length))
        hits.push({ page: p + 1, item })
    }),
  )
  return hits
}

/** Text items of every page, in the order the text layer renders them. */
export async function pageTexts(doc: PDFDocumentProxy): Promise<string[][]> {
  const out: string[][] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent()
    out.push(content.items.flatMap((i) => ('str' in i ? [i.str] : [])))
  }
  return out
}
