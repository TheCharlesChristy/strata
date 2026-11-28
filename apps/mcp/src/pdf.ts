import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import * as worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs'

// pdf.js parses on its in-process "fake worker" under Node. Handing it the worker module directly
// keeps the bundle self-contained (otherwise it imports pdf.worker.mjs from disk at runtime).
;(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker

/** Plain text of pages `from`..`to` (1-based, clamped to the document) and the page count. */
export async function pdfPages(
  bytes: Uint8Array,
  from: number,
  to: number,
): Promise<{ pages: number; text: string[] }> {
  const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, verbosity: 0 })
  const doc = await task.promise
  try {
    const last = Math.min(Math.max(to, from), doc.numPages)
    const text: string[] = []
    for (let n = Math.max(1, from); n <= last; n++) {
      const content = await (await doc.getPage(n)).getTextContent()
      text.push(
        content.items
          .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : ''))
          .join('')
          .replace(/[ \t]+\n/g, '\n')
          .trim(),
      )
    }
    return { pages: doc.numPages, text }
  } finally {
    await task.destroy()
  }
}
