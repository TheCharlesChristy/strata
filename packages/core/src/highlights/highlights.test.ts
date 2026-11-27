import { describe, expect, it } from 'vitest'
import { History } from '../history'
import { MemoryFs } from '../testing/memfs'
import { createHighlights, type NewHighlight } from './highlights'

const sample = (text: string): NewHighlight => ({
  paperId: 'okafor2021graph',
  page: 2,
  rects: [{ x: 0.1, y: 0.2, w: 0.5, h: 0.02 }],
  colour: '#3451C6',
  meaning: 'supports',
  text,
})

function setup() {
  const fs = new MemoryFs()
  const history = new History()
  let n = 0
  return { fs, history, hl: createHighlights(fs, history, () => `h${++n}`) }
}

describe('highlights', () => {
  it('stores highlights per paper in highlights/<citekey>.json', async () => {
    const { hl, fs } = setup()
    expect(await hl.list('okafor2021graph')).toEqual([])
    expect(await hl.add(sample('first'))).toBe('h1')
    await hl.add(sample('second'))
    expect((await hl.list('okafor2021graph')).map((h) => h.text)).toEqual(['first', 'second'])
    expect([...fs.files.keys()]).toEqual(['highlights/okafor2021graph.json'])
  })

  it('undoes and redoes add and remove', async () => {
    const { hl, history, fs } = setup()
    const id = await hl.add(sample('first'))
    await history.undo()
    expect(fs.files.size).toBe(0)
    await history.redo()
    expect(await hl.list('okafor2021graph')).toHaveLength(1)
    await hl.remove('okafor2021graph', id)
    expect(fs.files.size).toBe(0)
    await history.undo()
    expect((await hl.list('okafor2021graph'))[0]?.text).toBe('first')
  })

  it('ignores a corrupt file and unknown ids', async () => {
    const { hl, fs } = setup()
    await fs.writeText('highlights/x.json', '{oops')
    expect(await hl.list('x')).toEqual([])
    await hl.remove('x', 'nope')
    expect(fs.files.get('highlights/x.json')).toBe('{oops')
    await expect(hl.add({ ...sample('t'), paperId: 'x' })).rejects.toThrow()
    expect(fs.files.get('highlights/x.json')).toBe('{oops')
  })

  it('rejects paper ids that are not file names', async () => {
    const { hl } = setup()
    expect(await hl.list('../../x')).toEqual([])
    await expect(hl.add({ ...sample('t'), paperId: '../../x' })).rejects.toThrow('Invalid id')
  })
})
