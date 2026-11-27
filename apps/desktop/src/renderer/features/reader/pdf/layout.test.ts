import { describe, expect, it } from 'vitest'
import { currentPage, GAP, layoutPages, PAD, scrollOffset, visibleRange } from './layout'

const sizes = Array.from({ length: 10 }, () => ({ w: 100, h: 200 }))

describe('pdf layout', () => {
  const l = layoutPages(sizes, 2)

  it('stacks pages with gaps and padding', () => {
    expect(l.heights[0]).toBe(400)
    expect(l.tops[1]).toBe(PAD + 400 + GAP)
    expect(l.total).toBe(PAD + 10 * 400 + 9 * GAP + PAD)
  })

  it('finds the pages near the viewport', () => {
    expect(visibleRange(l, 0, 500, 0)).toEqual([0, 1])
    const [first, last] = visibleRange(l, 2000, 500, 400)
    expect(first).toBeGreaterThan(0)
    expect(last).toBeLessThan(9)
    expect(visibleRange(l, 99999, 500, 0)).toEqual([9, 9])
  })

  it('reports the current page and round-trips a scroll position', () => {
    expect(currentPage(l, 0, 600)).toBe(1)
    expect(currentPage(l, scrollOffset(l, 4, 0), 600)).toBe(4)
    expect(scrollOffset(l, 3, 0.5)).toBe(l.tops[2]! + 200 - PAD)
  })
})
