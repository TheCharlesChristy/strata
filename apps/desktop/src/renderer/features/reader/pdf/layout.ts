/** Vertical page layout of the scroll area; pure, so virtualisation can be tested. */
export interface PageSize {
  w: number
  h: number
}

export interface Layout {
  tops: number[]
  heights: number[]
  total: number
}

export const GAP = 12
export const PAD = 16

export function layoutPages(sizes: PageSize[], scale: number): Layout {
  let y = PAD
  const tops: number[] = []
  const heights = sizes.map((s) => s.h * scale)
  heights.forEach((h) => {
    tops.push(y)
    y += h + GAP
  })
  return { tops, heights, total: y - GAP + PAD }
}

/** 0-based inclusive range of pages that intersect the viewport plus `overscan` pixels. */
export function visibleRange(
  l: Layout,
  scrollTop: number,
  viewHeight: number,
  overscan: number,
): [number, number] {
  const from = scrollTop - overscan
  const to = scrollTop + viewHeight + overscan
  let first = l.tops.findIndex((t, i) => t + l.heights[i]! >= from)
  if (first < 0) first = l.tops.length - 1
  let last = first
  while (last + 1 < l.tops.length && l.tops[last + 1]! <= to) last++
  return [first, last]
}

/** 1-based page under the upper third of the viewport. */
export function currentPage(l: Layout, scrollTop: number, viewHeight: number): number {
  const probe = scrollTop + viewHeight / 3
  let page = 1
  l.tops.forEach((t, i) => {
    if (t <= probe) page = i + 1
  })
  return page
}

/** Scroll offset that puts `page` (1-based) at the top, `fraction` of the page height down. */
export const scrollOffset = (l: Layout, page: number, fraction = 0): number =>
  (l.tops[page - 1] ?? 0) + fraction * (l.heights[page - 1] ?? 0) - PAD
