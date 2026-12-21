import { mkdtemp, readdir, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DownloadWatcher, type Candidate } from './watcher'

const pdf = (title: string) =>
  new TextEncoder().encode(`%PDF-1.4\n1 0 obj << /Title (${title}) >> endobj\n%%EOF`)

const papers: Candidate[] = [
  { id: 'gaps', title: 'Learning to Sense Spectrum Gaps with Tiny Networks' },
  { id: 'fpga', title: 'Fast Inference for Radio on Small FPGAs' },
]

describe('DownloadWatcher', () => {
  let dir: string
  let stored: Record<string, Uint8Array>
  let watcher: DownloadWatcher

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'strata-watch-'))
    stored = {}
    watcher = new DownloadWatcher(
      dir,
      {
        candidates: async () => papers.filter((p) => !stored[p.id]),
        attach: async (id, bytes) => (stored[id] ? false : ((stored[id] = bytes), true)),
        guess: () => 'fpga',
        changed: () => undefined,
      },
      { since: Date.now() },
    )
  })
  afterEach(() => rm(dir, { recursive: true, force: true }))

  /** The watcher waits for one unchanged size before it reads a file. */
  const settle = async () => {
    await watcher.poll()
    await watcher.poll()
  }

  it('attaches a PDF whose title matches and moves it out of the folder', async () => {
    await writeFile(
      join(dir, 'download.pdf'),
      pdf('Learning to sense spectrum gaps with tiny networks'),
    )
    await settle()
    expect(Object.keys(stored)).toEqual(['gaps'])
    expect(watcher.attached[0]).toMatchObject({ paperId: 'gaps', by: 'title' })
    expect(await readdir(dir)).toEqual([])
  })

  it('waits while the browser is still writing the file', async () => {
    await writeFile(join(dir, 'paper.pdf'), pdf('Fast Inference for Radio on Small FPGAs'))
    await writeFile(join(dir, 'paper.pdf.crdownload'), '')
    await settle()
    expect(stored).toEqual({})
    await rm(join(dir, 'paper.pdf.crdownload'))
    await settle()
    expect(Object.keys(stored)).toEqual(['fpga'])
  })

  it('asks about a PDF it cannot match, with the last opened paper as the guess', async () => {
    await writeFile(join(dir, '1-s2.0-S0000.pdf'), pdf('Untitled'))
    await settle()
    expect(stored).toEqual({})
    expect(watcher.unmatched).toMatchObject([{ fileName: '1-s2.0-S0000.pdf', guess: 'fpga' }])
    expect(await watcher.assign(watcher.unmatched[0]!.token, 'fpga')).toBeNull()
    expect(Object.keys(stored)).toEqual(['fpga'])
    expect(watcher.attached[0]).toMatchObject({ paperId: 'fpga', by: 'you' })
    expect(watcher.unmatched).toEqual([])
  })

  it('leaves a file alone when the user says it is not a paper', async () => {
    await writeFile(join(dir, 'invoice.pdf'), pdf('Invoice'))
    await settle()
    expect(await watcher.assign(watcher.unmatched[0]!.token, null)).toBeNull()
    expect(await readdir(dir)).toEqual(['invoice.pdf'])
  })

  it('ignores files from before it started and files that are not PDFs', async () => {
    const old = join(dir, 'old.pdf')
    await writeFile(old, pdf('Fast Inference for Radio on Small FPGAs'))
    const past = new Date(Date.now() - 3_600_000)
    await utimes(old, past, past)
    await writeFile(join(dir, 'login.pdf'), '<html>Sign in</html>')
    await settle()
    expect(stored).toEqual({})
    expect(watcher.unmatched).toEqual([])
  })
})
