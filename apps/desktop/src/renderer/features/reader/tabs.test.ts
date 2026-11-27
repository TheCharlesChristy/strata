import { describe, expect, it } from 'vitest'
import { addTab, closeTab, neighbour } from './tabs'

describe('reader tabs', () => {
  it('opens each paper once and picks a neighbour when closing', () => {
    ;['a', 'b', 'c', 'a'].forEach(addTab)
    expect(neighbour('a', 1)).toBe('b')
    expect(neighbour('a', -1)).toBe('c')
    expect(closeTab('b')).toBe('c')
    expect(closeTab('c')).toBe('a')
    expect(closeTab('a')).toBeNull()
  })
})
