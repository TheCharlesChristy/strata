import { mkdtemp, readdir, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createManifest, Index, Vault } from '@strata/core'
import { nodeFs } from './nodeFs'
import { sqliteSource } from './sqliteSource'

let dir: string
beforeEach(async () => void (dir = await mkdtemp(join(tmpdir(), 'strata-test-'))))
afterEach(() => rm(dir, { recursive: true, force: true }))

const until = async (ok: () => boolean) => {
  for (let i = 0; i < 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 20))
  expect(ok()).toBe(true)
}

describe('nodeFs', () => {
  it('reads, writes atomically (no temp files left), lists and removes', async () => {
    const fs = nodeFs(dir)
    expect(await fs.readText('papers/a.md')).toBeNull()
    expect(await fs.list('papers')).toEqual([])
    await fs.writeText('papers/a.md', 'hello')
    expect(await fs.readText('papers/a.md')).toBe('hello')
    expect(await readdir(join(dir, 'papers'))).toEqual(['a.md'])
    expect(await fs.list('papers')).toEqual(['a.md'])
    await fs.remove('papers/a.md')
    await fs.remove('papers/a.md')
    expect(await fs.readText('papers/a.md')).toBeNull()
  })

  it('drives a vault and index end to end, picking up edits made by another program', async () => {
    await writeFile(join(dir, 'strata.json'), JSON.stringify(createManifest('V', new Date())))
    await mkdir(join(dir, 'papers'))
    const fs = nodeFs(dir)
    const vault: Vault = await Vault.open(fs, {
      scheduleFlush: () => void setTimeout(() => void vault.flush(), 30),
    })
    const index = await Index.open(sqliteSource(dir))
    await index.rebuild(vault)
    index.attach(vault)
    const external: string[] = []
    vault.onChange((c) => c.origin === 'external' && external.push(c.id))

    await vault.write('paper', {
      id: 'own1',
      title: 'Ours',
      authors: [],
      addedAt: '',
      projects: {},
      notes: '',
    })
    // An editor saves a file behind our back.
    await writeFile(
      join(dir, 'papers', 'theirs.md'),
      '---\ntitle: Edited in an editor\n---\nplatypus',
    )
    await until(() => external.includes('theirs'))
    await index.idle()

    expect(external).toEqual(['theirs'])
    expect(index.search('platypus')[0]!.nodeId).toBe('paper:theirs')
    expect(
      index
        .entities('paper')
        .map((p) => p.id)
        .sort(),
    ).toEqual(['own1', 'theirs'])
    vault.close()
    index.close()
  })

  it('replaces a garbage index file and rebuilds from the files', async () => {
    await writeFile(join(dir, 'strata.json'), JSON.stringify(createManifest('V', new Date())))
    await mkdir(join(dir, 'papers'))
    await writeFile(join(dir, 'papers', 'a.md'), '---\ntitle: Alpha\n---\n')
    await mkdir(join(dir, '.strata'))
    await writeFile(join(dir, '.strata', 'index.sqlite'), 'this is not a database'.repeat(500))
    const vault = await Vault.open(nodeFs(dir), { scheduleFlush: () => {} })
    const index = await Index.open(sqliteSource(dir))
    await index.rebuild(vault)
    expect(index.search('alpha')).toHaveLength(1)
    index.close()
    vault.close()
  })
})
