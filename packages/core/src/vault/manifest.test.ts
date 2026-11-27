import { describe, expect, it } from 'vitest'
import { createManifest, parseManifest, validateVaultName } from './manifest'

describe('vault manifest', () => {
  it('round-trips', () => {
    const m = createManifest('Thesis', new Date('2026-01-02T03:04:05Z'))
    expect(parseManifest(JSON.stringify(m))).toEqual(m)
  })

  it('rejects foreign or broken files', () => {
    expect(() => parseManifest('{')).toThrow(/JSON/)
    expect(() => parseManifest('{"version":2}')).toThrow(/Not a Strata vault/)
  })

  it('validates folder names', () => {
    expect(validateVaultName('My review')).toBeNull()
    expect(validateVaultName('  ')).not.toBeNull()
    expect(validateVaultName('a/b')).not.toBeNull()
  })
})
