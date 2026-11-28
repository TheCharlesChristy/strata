const NAME = 'read-aloud'

/** Letters and digits only, lower case: PDF text layers split words, hyphenate and drop spaces. */
const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** The range of `text` inside `root`'s text nodes, or null when it is not (yet) on screen. */
export function findText(root: Element, text: string): Range | null {
  const want = key(text)
  if (!want) return null
  let flat = ''
  const at: [Text, number][] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    for (let i = 0; i < n.data.length; i++) {
      const k = key(n.data[i]!)
      flat += k
      for (let j = 0; j < k.length; j++) at.push([n, i])
    }
  }
  const i = flat.indexOf(want)
  if (i < 0) return null
  const [startNode, startOffset] = at[i]!
  const [endNode, endOffset] = at[i + want.length - 1]!
  const range = document.createRange()
  range.setStart(startNode, startOffset)
  range.setEnd(endNode, endOffset + 1)
  return range
}

/** Shows (or with null, clears) the read-aloud highlight; styled by ::highlight(read-aloud). */
export function showHighlight(range: Range | null): void {
  if (range) CSS.highlights.set(NAME, new Highlight(range))
  else CSS.highlights.delete(NAME)
}

/** Scrolls the nearest scrolling ancestor so `range` is in view, about a third from the top. */
export function reveal(range: Range): void {
  let el: Element | null = range.startContainer.parentElement
  while (el && !(el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY !== 'visible'))
    el = el.parentElement
  if (!el) return
  const box = el.getBoundingClientRect()
  const r = range.getBoundingClientRect()
  if (r.top >= box.top + 40 && r.bottom <= box.bottom - 40) return
  el.scrollBy({ top: r.top - box.top - box.height / 3, behavior: 'smooth' })
}
