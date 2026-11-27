import { describe, expect, it } from 'vitest'
import { API_METHODS } from '../../shared/api'
import { collectHandlers } from './collect'

const all = Object.fromEntries(Object.keys(API_METHODS).map((ns) => [ns, {}]))

describe('collectHandlers', () => {
  it('accepts one implementation per namespace', () => {
    expect(Object.keys(collectHandlers({ a: { handlers: all } }))).toHaveLength(
      Object.keys(API_METHODS).length,
    )
  })
  it('rejects a missing namespace', () => {
    expect(() => collectHandlers({})).toThrow(/No main handlers/)
  })
  it('rejects a duplicate namespace', () => {
    expect(() =>
      collectHandlers({ a: { handlers: all }, b: { handlers: { vault: {} as never } } }),
    ).toThrow(/twice/)
  })
})
