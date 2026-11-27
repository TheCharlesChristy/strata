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
})
