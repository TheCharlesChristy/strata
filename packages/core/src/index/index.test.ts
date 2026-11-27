import { describe, expect, it } from 'vitest'
import { createCommands } from '../commands'
import { History } from '../history'
import { openTestVault, samplePaper } from '../testing/fixture'
import { memorySource, sqlDb } from '../testing/sqlite'
import { Index } from './index'
import type { SqlSource } from './sqlite'

async function setup() {
  const { vault, fs } = await openTestVault()
  const source = memorySource()
  const index = await Index.open(source)
  index.attach(vault)
  const cmd = createCommands(vault, new History(), () => '2026-02-01T00:00:00.000Z')
  return { vault, fs, source, index, cmd }
}

describe('Index', () => {
  it('follows own writes and finds papers by title, abstract, notes and claims', async () => {
    const { index, cmd, vault } = await setup()
    const id = await cmd.addPaper(samplePaper(), 'p1')
    const claimId = await cmd.addClaim('p1', 'Navigation improves with clustering')
    await index.idle()

    expect(index.entities('paper').map((p) => p.id)).toEqual([id])
    expect(index.search('small worlds')[0]).toMatchObject({ nodeId: `paper:${id}` })
    expect(index.search('citat')[0]!.nodeId).toBe(`paper:${id}`) // prefix match, in the abstract
    expect(index.search('clustering')[0]!.nodeId).toBe(`claim:${claimId}`)
    expect(index.search('')).toEqual([])
    expect(index.search('"; DROP')).toEqual([])

    const paper = (await vault.read('paper', id))!
    await vault.write('paper', { ...paper, notes: 'remember the zebrafish point' })
    await index.idle()
    expect(index.search('zebrafish')).toHaveLength(1)
    expect(index.search('Okafor')).toHaveLength(1)
  })

  it('applies edits made by other programs, including deletes', async () => {
    const { index, vault, fs } = await setup()
    await fs.writeText('papers/new.md', '---\ntitle: Written by hand\n---\nquokka')
    await fs.writeText('papers/new2.md', '---\ntitle: Second\n---\n')
    await vault.flush()
    await index.idle()
    expect(index.search('quokka')).toHaveLength(1)

    await fs.writeText('papers/new.md', '---\ntitle: Written by hand\n---\nwombat')
    await vault.flush()
    await index.idle()
    expect(index.search('quokka')).toHaveLength(0)
    expect(index.search('wombat')).toHaveLength(1)

    await fs.remove('papers/new.md')
    await vault.flush()
    await index.idle()
    expect(index.entities('paper').map((p) => p.id)).toEqual(['new2'])
    expect(index.search('wombat')).toHaveLength(0)
  })

  it('indexes projects and research questions from the manifest', async () => {
    const { index, vault } = await setup()
    await vault.writeManifest(vault.manifest)
    await index.idle()
    expect(index.search('scale')[0]).toMatchObject({ nodeId: 'rq:rq2', kind: 'rq' })
    expect(index.search('tooling')[0]!.nodeId).toBe('project:p1')
  })

  it('rebuilds the whole index from the files', async () => {
    const { index, vault, cmd, source } = await setup()
    const id = await cmd.addPaper(samplePaper(), 'p1')
    await cmd.linkRq(id, 'p1', 'rq1', 'high')
    await index.idle()
    // Index built by a fresh process: same content from the files alone.
    const fresh = await Index.open(source)
    await fresh.rebuild(vault)
    expect(fresh.entities('paper')).toEqual(index.entities('paper'))
    expect(fresh.search('Okafor')).toHaveLength(1)
    expect(fresh.neighbours(`paper:${id}`)).toEqual(['rq:rq1'])
    // Rebuilding twice does not duplicate rows.
    await fresh.rebuild(vault)
    expect(fresh.entities('paper')).toHaveLength(1)
    expect(fresh.search('Okafor')).toHaveLength(1)
  })

  it('walks the local graph, resolving wikilinks', async () => {
    const { index, cmd } = await setup()
    const a = await cmd.addPaper(samplePaper(), 'p1')
    await cmd.linkRq(a, 'p1', 'rq1', 'low')
    const c = await cmd.addClaim('p1', 'A claim', { rqIds: ['rq1'] })
    await cmd.linkEvidence(c, { paper: a, type: 'supports' })
    const concept = await cmd.addConcept('p1', 'Small world', `see [[${a}]]`)
    await index.idle()
    expect(index.neighbours(`paper:${a}`).sort()).toEqual(
      [`claim:${c}`, `concept:${concept}`, 'rq:rq1'].sort(),
    )
    expect(index.neighbours('rq:rq1', 2).sort()).toEqual(
      [`claim:${c}`, `concept:${concept}`, `paper:${a}`].sort(),
    )
  })

  it('throws a corrupt database away and starts over', async () => {
    const { vault, cmd } = await setup()
    await cmd.addPaper(samplePaper(), 'p1')
    let resets = 0
    let opens = 0
    const source: SqlSource = {
      open() {
        const db = sqlDb(':memory:')
        if (opens++ > 0) return db
        return {
          ...db,
          all: <T>(sql: string) =>
            sql.includes('quick_check') ? ([{ quick_check: 'bad' }] as T[]) : db.all<T>(sql),
        }
      },
      reset: () => void resets++,
    }
    const index = await Index.open(source)
    expect(resets).toBe(1)
    await index.rebuild(vault)
    expect(index.entities('paper')).toHaveLength(1)
  })

  it('recovers when applying a change fails', async () => {
    const { vault, cmd } = await setup()
    let opens = 0
    const source: SqlSource = {
      open() {
        const db = sqlDb(':memory:')
        if (opens++ > 0) return db
        return {
          ...db,
          run: (sql, ...p) =>
            sql.startsWith('INSERT OR REPLACE')
              ? (() => {
                  throw new Error('disk full')
                })()
              : db.run(sql, ...p),
        }
      },
      reset() {},
    }
    const index = await Index.open(source)
    index.attach(vault)
    await cmd.addPaper(samplePaper(), 'p1')
    await index.idle()
    expect(opens).toBe(2)
    expect(index.entities('paper')).toHaveLength(1)
  })
})
