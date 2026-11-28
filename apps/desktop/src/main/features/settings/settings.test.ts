import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

const dir = mkdtempSync(join(tmpdir(), 'strata-settings-'))
const nativeTheme = { themeSource: 'system' }
vi.mock('electron', () => ({ app: { getPath: () => dir }, nativeTheme }))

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

  it('applies the theme to the native theme as it saves', async () => {
    const { handlers } = await import('./index')
    await (handlers.settings as { set(p: object): Promise<unknown> }).set({ theme: 'dark' })
    expect(nativeTheme.themeSource).toBe('dark')
  })
})
