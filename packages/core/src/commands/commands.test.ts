import { describe, expect, it } from 'vitest'
import { History } from '../history'
import { openTestVault, samplePaper } from '../testing/fixture'
import { createCommands } from '.'

async function setup() {
  const { vault, fs } = await openTestVault()
  const history = new History()
  const cmd = createCommands(vault, history, () => '2026-02-01T00:00:00.000Z')
  const id = await cmd.addPaper(samplePaper(), 'p1')
  const paper = async () => (await vault.read('paper', id))!
  return { vault, fs, history, cmd, id, paper }
}

describe('commands', () => {
  it('adds a paper with a stable citekey, defaulting to to-read in the project', async () => {
    const { cmd, id, paper, vault } = await setup()
    expect(id).toBe('okafor2021graph')
    expect(await paper()).toMatchObject({
      addedAt: '2026-02-01T00:00:00.000Z',
      projects: { p1: { status: 'to-read' } },
    })
    expect(await cmd.addPaper(samplePaper())).toBe('okafor2021grapha')
    expect((await vault.read('paper', 'okafor2021grapha'))!.projects).toEqual({})
    await cmd.setStatus(id, 'p1', 'read')
    expect((await paper()).id).toBe('okafor2021graph')
  })

  it('sets status per project and undoes/redoes it', async () => {
    const { cmd, history, paper, id } = await setup()
    await cmd.setStatus(id, 'p1', 'read')
    await cmd.setStatus(id, 'p2', 'excluded', 'off topic')
    expect((await paper()).projects).toMatchObject({
      p1: { status: 'read' },
      p2: { status: 'excluded', excludedReason: 'off topic' },
    })
    await history.undo()
    expect((await paper()).projects.p2).toBeUndefined()
    await history.undo()
    expect((await paper()).projects.p1!.status).toBe('to-read')
    await history.redo()
    expect((await paper()).projects.p1!.status).toBe('read')
  })

  it('saves notes without adding an undo step', async () => {
    const { cmd, history, paper, vault, id } = await setup()
    await cmd.setNotes(id, '# Notes\nuseful')
    expect((await paper()).notes).toBe('# Notes\nuseful')
    await history.undo() // steps back over addPaper, not the notes
    expect(await vault.read('paper', id)).toBeNull()
    await expect(cmd.setNotes('nope', 'x')).rejects.toThrow('No paper')
  })

  it('links, re-weights and unlinks RQs', async () => {
    const { cmd, history, paper, id } = await setup()
    await cmd.linkRq(id, 'p1', 'rq1', 'low')
    await cmd.linkRq(id, 'p1', 'rq1', 'high')
    await cmd.linkRq(id, 'p1', 'rq2', 'medium')
    expect((await paper()).projects.p1!.rqs).toEqual([
      { rq: 'rq1', relevance: 'high' },
      { rq: 'rq2', relevance: 'medium' },
    ])
    await cmd.unlinkRq(id, 'p1', 'rq1')
    expect((await paper()).projects.p1!.rqs).toEqual([{ rq: 'rq2', relevance: 'medium' }])
    await history.undo()
    expect((await paper()).projects.p1!.rqs).toHaveLength(2)
  })

  it('sets and clears dimension values with evidence, single vs multi', async () => {
    const { cmd, history, paper, id } = await setup()
    await cmd.setValue(id, 'p1', 'method', { value: 'case', quote: 'we ran a case', page: 5 })
    await cmd.setValue(id, 'p1', 'method', { value: 'survey' })
    await cmd.setValue(id, 'p1', 'tags', { value: 'viz' })
    await cmd.setValue(id, 'p1', 'tags', { value: 'perf' })
    await cmd.setValue(id, 'p1', 'tags', { value: 'viz', page: 1 })
    let v = (await paper()).projects.p1!.values
    expect(v.method).toEqual([{ value: 'survey' }])
    expect(v.tags).toEqual([{ value: 'perf' }, { value: 'viz', page: 1 }])
    await cmd.clearValue(id, 'p1', 'tags', 'perf')
    expect((await paper()).projects.p1!.values.tags).toEqual([{ value: 'viz', page: 1 }])
    await cmd.clearValue(id, 'p1', 'method')
    v = (await paper()).projects.p1!.values
    expect(v.method).toBeUndefined()
    await history.undo()
    expect((await paper()).projects.p1!.values.method).toEqual([{ value: 'survey' }])
  })

  it('archives and restores papers without deleting them', async () => {
    const { cmd, history, paper, id, vault } = await setup()
    await cmd.archivePaper(id, 'p1')
    expect((await paper()).projects.p1!.archived).toBe(true)
    expect(await vault.ids('paper')).toEqual([id])
    await history.undo()
    expect((await paper()).projects.p1!.archived).toBeUndefined()
    await cmd.setTriage(id, 'p1', 'include', 'fits')
    expect((await paper()).projects.p1!.triage).toMatchObject({
      decision: 'include',
      reason: 'fits',
    })
  })

  it('adds, edits, archives claims and links evidence', async () => {
    const { cmd, history, vault, id } = await setup()
    const c = await cmd.addClaim('p1', 'Graphs help comprehension!', { rqIds: ['rq1'] })
    expect(c).toBe('graphs-help-comprehension')
    expect(await cmd.addClaim('p1', 'Graphs help comprehension!')).toBe(
      'graphs-help-comprehensiona',
    )
    await cmd.linkEvidence(c, { paper: id, type: 'supports', quote: 'yes', page: 2 })
    await cmd.linkEvidence(c, { paper: id, type: 'qualifies' })
    expect((await vault.read('claim', c))!.evidence).toEqual([{ paper: id, type: 'qualifies' }])
    await cmd.editClaim(c, { text: 'Edited' })
    expect(await vault.read('claim', c)).toMatchObject({ text: 'Edited', id: c })
    await cmd.archiveClaim(c)
    expect((await vault.read('claim', c))!.archived).toBe(true)
    await cmd.archiveClaim(c, false)
    expect((await vault.read('claim', c))!.archived).toBeUndefined()
    await cmd.unlinkEvidence(c, id)
    expect((await vault.read('claim', c))!.evidence).toEqual([])
    await history.undo()
    expect((await vault.read('claim', c))!.evidence).toHaveLength(1)
  })

  it('undoing a creation deletes the file, redo brings it back', async () => {
    const { cmd, history, vault } = await setup()
    const concept = await cmd.addConcept('p1', 'Small world', 'body')
    expect(await vault.ids('concept')).toEqual([concept])
    await history.undo()
    expect(await vault.ids('concept')).toEqual([])
    await history.redo()
    expect((await vault.read('concept', concept))!.body).toBe('body')
  })

  it('fails clearly for unknown entities and leaves history untouched', async () => {
    const { cmd, history } = await setup()
    const before = history.canRedo
    await expect(cmd.setStatus('ghost', 'p1', 'read')).rejects.toThrow(/No paper "ghost"/)
    expect(history.canRedo).toBe(before)
  })
})
