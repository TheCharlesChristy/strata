import { describe, expect, it } from 'vitest'
import { History } from '../history'
import { openTestVault, samplePaper } from '../testing/fixture'
import { createCommands } from '.'

describe('saveSetup', () => {
  it('merges option values, edits the manifest, and undoes/redoes both', async () => {
    const { vault } = await openTestVault()
    const history = new History()
    const cmd = createCommands(vault, history)
    const id = await cmd.addPaper(samplePaper(), 'p1')
    await cmd.setValue(id, 'p1', 'tags', { value: 'viz' })
    await cmd.setValue(id, 'p1', 'tags', { value: 'perf' })
    const values = async () => (await vault.read('paper', id))!.projects.p1!.values.tags

    const merge = { projectId: 'p1', dimensionId: 'tags', from: ['viz', 'perf'], to: 'viz' }
    await cmd.saveSetup({ ...vault.manifest, name: 'Renamed' }, [merge])
    expect(await values()).toEqual([{ value: 'viz' }])
    expect(vault.manifest.name).toBe('Renamed')

    await history.undo()
    expect(await values()).toHaveLength(2)
    expect(vault.manifest.name).toBe('Test library')
    await history.redo()
    expect(await values()).toHaveLength(1)

    await cmd.saveSetup(vault.manifest, [{ ...merge, from: ['viz'], to: null }])
    expect(await values()).toBeUndefined()
  })

  it('clears all values of a dimension and unlinks removed questions', async () => {
    const { vault } = await openTestVault()
    const cmd = createCommands(vault, new History())
    const id = await cmd.addPaper(samplePaper(), 'p1')
    await cmd.setValue(id, 'p1', 'tags', { value: 'viz' })
    await cmd.linkRq(id, 'p1', 'rq1', 'high')
    await cmd.saveSetup(
      vault.manifest,
      [{ projectId: 'p1', dimensionId: 'tags', from: 'all', to: null }],
      { rqs: ['rq1'] },
    )
    const data = (await vault.read('paper', id))!.projects.p1!
    expect(data.values.tags).toBeUndefined()
    expect(data.rqs).toEqual([])
  })
})
