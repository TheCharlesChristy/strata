import type { Highlight } from '@strata/core'

/** A text selection inside one PDF page, ready to become a highlight. */
export interface PdfSelection {
  page: number
  /** Rects as fractions of the page size. */
  rects: Highlight['rects']
  text: string
  /** Viewport position just below the selection, where the toolbar goes. */
  anchor: { x: number; y: number }
}

const elementOf = (n: Node): Element | null => (n instanceof Element ? n : n.parentElement)

/** The current selection if it starts inside a page of `root`; only the first page is kept. */
export function readSelection(root: HTMLElement): PdfSelection | null {
  const sel = window.getSelection()
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null
  const range = sel.getRangeAt(0)
  const pageEl = elementOf(range.startContainer)?.closest<HTMLElement>('.pdf-page')
  const text = sel.toString().replace(/\s+/g, ' ').trim()
  if (!pageEl || !root.contains(pageEl) || !text) return null

  const box = pageEl.getBoundingClientRect()
  const rects: Highlight['rects'] = []
  let bottom = box.top
  let right = box.left
  // One rect per text span: range.getClientRects() also returns boxes of whole elements.
  pageEl.querySelectorAll<HTMLElement>('.textLayer span:not(.markedContent)').forEach((span) => {
    if (span.querySelector('span') || !range.intersectsNode(span)) return
    const part = document.createRange()
    part.selectNodeContents(span)
    if (span.contains(range.startContainer)) part.setStart(range.startContainer, range.startOffset)
    if (span.contains(range.endContainer)) part.setEnd(range.endContainer, range.endOffset)
    const r = part.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) return
    rects.push({
      x: (r.left - box.left) / box.width,
      y: (r.top - box.top) / box.height,
      w: r.width / box.width,
      h: r.height / box.height,
    })
    bottom = Math.max(bottom, r.bottom)
    right = r.right
  })
  if (!rects.length) return null
  return { page: Number(pageEl.dataset['page']), rects, text, anchor: { x: right, y: bottom } }
}
