import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildGraph, Vault } from '@strata/core'
import { nodeFs } from '../vault/nodeFs'

let dir: string
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'strata-gen-'))
  execFileSync('node', [join(__dirname, '../../../../scripts/gen-vault.mjs'), dir, '150'])
})
afterAll(() => rm(dir, { recursive: true, force: true }))

describe('scripts/gen-vault.mjs', () => {
  it('writes a vault the app can open, with a graph of the requested size', async () => {
    const vault = await Vault.open(nodeFs(dir), { scheduleFlush: () => {} })
    expect(vault.problems).toEqual([])
    const [papers, claims, concepts] = await Promise.all([
      vault.readAll('paper'),
      vault.readAll('claim'),
      vault.readAll('concept'),
    ])
    const graph = buildGraph({ ...vault.manifest, papers, claims, concepts }, 'p1')
    expect(graph.nodes.filter((n) => n.kind === 'paper')).toHaveLength(150)
    expect(graph.nodes.filter((n) => n.kind === 'rq')).toHaveLength(8)
    expect(graph.edges.filter((e) => e.kind === 'informs').length).toBeGreaterThanOrEqual(150)
    vault.close()
  })
})
