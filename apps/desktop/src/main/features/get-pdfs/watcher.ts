import { randomUUID } from 'node:crypto'
import { access, readdir, readFile, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { matchPdf, pdfMeta, type Paper } from '@strata/core'
import type { AttachedPdf, UnmatchedPdf } from '../../../shared/api/getPdfs'

export type Candidate = Pick<Paper, 'id' | 'title' | 'doi'>

export interface WatcherDeps {
  /** The papers a new PDF may belong to (the project's missing ones), read fresh for each file. */
  candidates(): Promise<Candidate[]>
  /** Stores the PDF as the paper's attachment; false when the paper already has one. */
  attach(paperId: string, bytes: Uint8Array): Promise<boolean>
  /** The paper whose page the user opened last, if it is still recent. */
  guess(): string | null
  /** Called after each change so the UI can refresh. */
  changed(): void
}

export interface WatcherOptions {
  pollMs?: number
  /** Files older than this (ms since epoch) were there before we started and are ignored. */
  since?: number
}

const PARTIAL = ['.crdownload', '.part', '.download', '.partial']

/**
 * Watches one folder (normally Downloads) for new PDFs, by polling: fs.watch misses renames on some
 * systems and fires many times per download. A file is read only once its size has stopped changing
 * and the browser's partial file is gone. Matched PDFs are attached and moved out of the folder;
 * the rest wait in `unmatched` for the user.
 */
export class DownloadWatcher {
  readonly unmatched: (UnmatchedPdf & { path: string })[] = []
  readonly attached: AttachedPdf[] = []
  problem: string | null = null

  private timer: NodeJS.Timeout | null = null
  private readonly sizes = new Map<string, number>()
  private readonly seen = new Set<string>()
  private busy = false
  private readonly pollMs: number
  private readonly since: number

  constructor(
    readonly folder: string,
    private readonly deps: WatcherDeps,
    opts: WatcherOptions = {},
  ) {
    this.pollMs = opts.pollMs ?? 1500
    // A little slack: file systems round mtimes, and the user may click just after the download ends.
    this.since = (opts.since ?? Date.now()) - 2000
  }

  get watching(): boolean {
    return this.timer !== null
  }

  start(): void {
    if (this.timer) return
    this.timer = setInterval(() => void this.poll(), this.pollMs)
    void this.poll()
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  /** One pass over the folder; public so tests can drive it without timers. */
  async poll(): Promise<void> {
    if (this.busy) return
    this.busy = true
    try {
      const names = await readdir(this.folder)
      this.problem = null
      const present = new Set(names)
      for (const name of names) {
        if (!/\.pdf$/i.test(name) || PARTIAL.some((ext) => present.has(name + ext))) continue
        const path = join(this.folder, name)
        const info = await stat(path).catch(() => null)
        if (!info?.isFile() || info.size === 0 || info.mtimeMs < this.since) continue
        const key = `${name}|${info.mtimeMs}|${info.size}`
        if (this.seen.has(key)) continue
        if (this.sizes.get(name) !== info.size) {
          this.sizes.set(name, info.size) // still growing, or first sight: look again next time
          continue
        }
        this.sizes.delete(name)
        this.seen.add(key)
        await this.take(name, path)
      }
    } catch (e) {
      this.problem = `Cannot read ${this.folder}: ${e instanceof Error ? e.message : String(e)}`
      this.deps.changed()
    } finally {
      this.busy = false
    }
  }

  private async take(fileName: string, path: string): Promise<void> {
    const bytes = new Uint8Array(await readFile(path))
    if (String.fromCharCode(...bytes.subarray(0, 5)) !== '%PDF-') return // a login page saved as .pdf
    const candidates = await this.deps.candidates()
    if (!candidates.length) return
    const meta = pdfMeta(bytes, fileName)
    const match = matchPdf({ title: meta.title, doi: meta.doi, fileName }, candidates)
    if (match) {
      const paper = candidates.find((c) => c.id === match.paperId)!
      if (await this.store(paper, bytes, path, fileName, match.by)) return
    }
    const guess = this.deps.guess()
    this.unmatched.push({
      token: randomUUID(),
      fileName,
      path,
      guess: guess && candidates.some((c) => c.id === guess) ? guess : null,
    })
    this.deps.changed()
  }

  /** Attaches and then removes the original, so the PDF ends up in the project only ("moved"). */
  private async store(
    paper: Candidate,
    bytes: Uint8Array,
    path: string,
    fileName: string,
    by: AttachedPdf['by'],
  ): Promise<boolean> {
    if (!(await this.deps.attach(paper.id, bytes))) return false
    await rm(path, { force: true })
    this.attached.unshift({ paperId: paper.id, title: paper.title, fileName, by })
    this.deps.changed()
    return true
  }

  /** The user's answer for an unmatched PDF: a paper to attach it to, or null to leave it be. */
  async assign(token: string, paperId: string | null): Promise<string | null> {
    const at = this.unmatched.findIndex((u) => u.token === token)
    if (at < 0) return 'That file is no longer waiting'
    const item = this.unmatched[at]!
    if (paperId) {
      const paper = (await this.deps.candidates()).find((c) => c.id === paperId)
      if (!paper) return 'That paper already has a PDF, or is not in this project'
      const exists = await access(item.path).then(
        () => true,
        () => false,
      )
      if (!exists) {
        this.unmatched.splice(at, 1)
        return 'The file was moved or deleted'
      }
      const bytes = new Uint8Array(await readFile(item.path))
      if (!(await this.store(paper, bytes, item.path, item.fileName, 'you')))
        return 'That paper already has a PDF'
    }
    this.unmatched.splice(at, 1)
    this.deps.changed()
    return null
  }
}
