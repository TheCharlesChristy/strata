import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

const dir = mkdtempSync(join(tmpdir(), 'strata-settings-'))
vi.mock('electron', () => ({ app: { getPath: () => dir } }))

describe('settings', () => {
  it('saves a patch when called detached, as the IPC layer calls it', async () => {
    const { handlers } = await import('./index')
    const { set, get } = handlers.settings as {
      set(p: object): Promise<unknown>
      get(): Promise<unknown>
    }
    await set({ citationStyle: 'harvard' })
    expect(await get()).toMatchObject({ citationStyle: 'harvard', contactEmail: '' })
  })
})
