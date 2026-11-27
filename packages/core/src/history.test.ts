import { describe, expect, it } from 'vitest'
import { History } from './history'

const counter = () => {
  const state = { n: 0 }
  const add = (label: string, by: number) => ({
    label,
    do: () => void (state.n += by),
    undo: () => void (state.n -= by),
  })
  return { state, add }
}

describe('History', () => {
  it('undoes and redoes labelled entries in order', async () => {
    const h = new History()
    const { state, add } = counter()
    await h.execute(add('add 1', 1))
    await h.execute(add('add 10', 10))
    expect(state.n).toBe(11)
    expect(await h.undo()).toBe('add 10')
    expect(state.n).toBe(1)
    expect(await h.redo()).toBe('add 10')
    expect(state.n).toBe(11)
    expect(await new History().undo()).toBeNull()
  })

  it('merges entries executed in a group into one step', async () => {
    const h = new History()
    const { state, add } = counter()
    h.begin()
    await h.execute(add('a', 1))
    await h.execute(add('b', 10))
    h.end('both')
    expect(await h.undo()).toBe('both')
    expect(state.n).toBe(0)
    expect(await h.redo()).toBe('both')
    expect(state.n).toBe(11)
    h.begin()
    h.end('empty')
    await h.undo()
    expect(h.canUndo).toBe(false)
  })

  it('discards the redo branch on a new action and respects the limit', async () => {
    const h = new History(2)
    const { state, add } = counter()
    await h.execute(add('a', 1))
    await h.undo()
    await h.execute(add('b', 2))
    expect(h.canRedo).toBe(false)
    await h.execute(add('c', 3))
    await h.execute(add('d', 4))
    await h.undo()
    await h.undo()
    expect(h.canUndo).toBe(false)
    expect(state.n).toBe(2)
  })

  it('keeps the entry when undo throws', async () => {
    const h = new History()
    await h.execute({
      label: 'x',
      do: () => {},
      undo: () => {
        throw new Error('boom')
      },
    })
    await expect(h.undo()).rejects.toThrow('boom')
    expect(h.canUndo).toBe(true)
  })
})
