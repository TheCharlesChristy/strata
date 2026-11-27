import { describe, expect, it } from 'vitest'
import { MemoryFs } from '../testing/memfs'
import { openTestVault, sampleManifest } from '../testing/fixture'
import type { Claim, Concept, Paper } from '../model/types'
import { Vault, type VaultChange } from './vault'

const paper: Paper = {
  id: 'okafor2021graph',
  title: 'The Graph: of "Small" Worlds',
  authors: [{ family: 'Okafor', given: 'Ada' }],
  year: 2021,
  addedAt: '2026-01-02T00:00:00.000Z',
  cites: ['lindqvist2019layout'],
  projects: {
    p1: {
      status: 'reading',
      rqs: [{ rq: 'rq1', relevance: 'high' }],
      values: { method: [{ value: 'case', quote: 'a case: study', page: 4 }] },
    },
  },
  notes: '# Notes\n\nSecond line with [[a-link]].',
}

describe('Vault', () => {
  it('rejects a folder without strata.json', async () => {
    await expect(Vault.open(new MemoryFs(), { scheduleFlush: () => {} })).rejects.toThrow(
      /not a Strata vault/,
    )
  })

  it('round-trips papers, claims and concepts through markdown files', async () => {
    const { vault, fs } = await openTestVault()
    const claim: Claim = {
      id: 'graphs-help',
      projectId: 'p1',
      text: 'Graphs help: sometimes',
      rqIds: ['rq1'],
      createdFrom: 'manual',
      createdAt: '2026-01-03T00:00:00.000Z',
      evidence: [{ paper: paper.id, type: 'supports', quote: 'yes', page: 2 }],
      discussion: 'Some discussion.',
    }
    const concept: Concept = {
      id: 'small-world',
      projectId: 'p1',
      title: 'Small world',
      createdAt: '2026-01-03T00:00:00.000Z',
      body: 'See [[okafor2021graph]].',
    }
    await vault.write('paper', paper)
    await vault.write('claim', claim)
    await vault.write('concept', concept)

    expect(fs.files.get('papers/okafor2021graph.md')).toMatch(/^---\n[\s\S]*---\n\n# Notes/)
    expect(await vault.read('paper', paper.id)).toEqual(paper)
    expect(await vault.read('claim', claim.id)).toEqual(claim)
    expect(await vault.read('concept', concept.id)).toEqual(concept)
    expect(await vault.ids('paper')).toEqual([paper.id])
    expect(await vault.read('paper', 'missing')).toBeNull()
  })

  it('fills defaults for hand-written files and reports unreadable ones', async () => {
    const { vault, fs } = await openTestVault()
    fs.files.set('papers/hand.md', '---\ntitle: Handmade\nprojects:\n  p1: {}\n---\nbody')
    fs.files.set('papers/broken.md', '---\n- not a mapping\n---\n')
    const all = await vault.readAll('paper')
    expect(all).toHaveLength(1)
    expect(all[0]).toMatchObject({ id: 'hand', title: 'Handmade', notes: 'body', authors: [] })
    expect(all[0]!.projects.p1).toEqual({ status: 'to-read', rqs: [], values: {} })
    expect(vault.problems[0]).toMatch(/papers\/broken\.md/)
  })

  it('persists the manifest', async () => {
    const { vault, fs } = await openTestVault()
    await vault.writeManifest({ ...sampleManifest(), name: 'Renamed' })
    expect(JSON.parse(fs.files.get('strata.json')!).name).toBe('Renamed')
    expect(vault.manifest.name).toBe('Renamed')
  })

  describe('watching', () => {
    async function watched() {
      const fs = new MemoryFs()
      await fs.writeText('strata.json', JSON.stringify(sampleManifest()))
      const vault = await Vault.open(fs, { scheduleFlush: () => {} })
      const changes: VaultChange[] = []
      vault.onChange((c) => changes.push(c))
      return { fs, vault, changes }
    }

    it('announces own writes as self and ignores their watcher echo', async () => {
      const { vault, changes } = await watched()
      await vault.write('paper', paper)
      await vault.flush()
      expect(changes).toEqual([{ kind: 'paper', id: paper.id, op: 'upsert', origin: 'self' }])
    })

    it('announces edits made by other programs once, with the new content readable', async () => {
      const { vault, fs, changes } = await watched()
      await vault.write('paper', paper)
      await vault.flush()
      changes.length = 0

      await fs.writeText('papers/okafor2021graph.md', '---\ntitle: Edited elsewhere\n---\n')
      await fs.writeText('papers/okafor2021graph.md', '---\ntitle: Edited again\n---\n')
      await fs.writeText('papers/new.md', '---\ntitle: New\n---\n')
      await fs.writeText('papers/.new.md.tmp', 'ignored')
      await fs.writeText('notes.txt', 'ignored')
      await vault.flush()

      expect(changes).toEqual([
        { kind: 'paper', id: paper.id, op: 'upsert', origin: 'external' },
        { kind: 'paper', id: 'new', op: 'upsert', origin: 'external' },
      ])
      expect((await vault.read('paper', paper.id))!.title).toBe('Edited again')
    })

    it('announces external deletes but not our own', async () => {
      const { vault, fs, changes } = await watched()
      await vault.write('paper', paper)
      await vault.remove('paper', paper.id)
      await vault.flush()
      expect(changes.map((c) => c.origin)).toEqual(['self', 'self'])

      await fs.writeText('papers/x.md', '---\ntitle: X\n---\n')
      await vault.flush()
      changes.length = 0
      await fs.remove('papers/x.md')
      await vault.flush()
      expect(changes).toEqual([{ kind: 'paper', id: 'x', op: 'remove', origin: 'external' }])
    })

    it('picks up an externally edited manifest and skips an invalid one', async () => {
      const { vault, fs, changes } = await watched()
      await fs.writeText('strata.json', JSON.stringify({ ...sampleManifest(), name: 'Edited' }))
      await vault.flush()
      expect(vault.manifest.name).toBe('Edited')
      expect(changes).toEqual([{ kind: 'manifest', id: '', op: 'upsert', origin: 'external' }])

      await fs.writeText('strata.json', '{ nope')
      await vault.flush()
      expect(vault.manifest.name).toBe('Edited')
      expect(vault.problems.at(-1)).toMatch(/strata\.json/)
    })

    it('asks for one flush per burst of events', async () => {
      const fs = new MemoryFs()
      await fs.writeText('strata.json', JSON.stringify(sampleManifest()))
      let scheduled = 0
      const vault = await Vault.open(fs, { scheduleFlush: () => scheduled++ })
      await fs.writeText('papers/a.md', 'x')
      await fs.writeText('papers/b.md', 'x')
      expect(scheduled).toBe(1)
      await vault.flush()
      await fs.writeText('papers/c.md', 'x')
      expect(scheduled).toBe(2)
    })
  })
})
