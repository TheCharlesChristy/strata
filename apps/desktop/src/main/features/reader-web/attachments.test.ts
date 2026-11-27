import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { storePdf } from './attachments'

let dir: string
beforeEach(async () => void (dir = await mkdtemp(join(tmpdir(), 'strata-att-'))))
afterEach(() => rm(dir, { recursive: true, force: true }))

describe('storePdf', () => {
  it('stores a PDF under attachments/<id>.pdf', async () => {
    const src = join(dir, 'dl.pdf')
    await writeFile(src, '%PDF-1.7 fictional')
    expect(await storePdf(dir, 'rivera2021sleep', src)).toBe('attachments/rivera2021sleep.pdf')
    expect(await readFile(join(dir, 'attachments/rivera2021sleep.pdf'), 'utf8')).toContain('%PDF')
    expect(await readdir(join(dir, 'attachments'))).toEqual(['rivera2021sleep.pdf'])
  })

  it('rejects non-PDF content and unsafe ids', async () => {
    const src = join(dir, 'page.html')
    await writeFile(src, '<html>paywall</html>')
    await expect(storePdf(dir, 'a2020b', src)).rejects.toThrow('not a PDF')
    await writeFile(src, '%PDF-1.4')
    await expect(storePdf(dir, '../evil', src)).rejects.toThrow('Invalid')
  })
})
