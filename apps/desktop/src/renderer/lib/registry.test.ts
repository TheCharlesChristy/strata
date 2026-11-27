import { expect, it } from 'vitest'
import { createRegistry } from './registry'

it('registers, replaces by id and unregisters', () => {
  const r = createRegistry<{ id: string; n: number }>()
  const off = r.register({ id: 'a', n: 1 })
  r.register({ id: 'a', n: 2 })
  expect(r.get()).toEqual([{ id: 'a', n: 2 }])
  off()
  expect(r.get()).toHaveLength(1) // the replaced item's remover is a no-op
})
