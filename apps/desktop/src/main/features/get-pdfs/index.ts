import { existsSync } from 'node:fs'
import { app, BrowserWindow, dialog, shell } from 'electron'
import {
  missingPdfQueue,
  paperPageUrl,
  type MissingPdf,
  type NetError,
  type Paper,
} from '@strata/core'
import type { StrataApi } from '../../../shared/api'
import type { FreeFindProgress, WatchState } from '../../../shared/api/getPdfs'
import type { Handlers } from '../../ipc'
import { attachmentFile, writeAttachment } from '../../attachments'
import { readJson, writeJson } from '../../jsonStore'
import { net, refreshEmail } from '../import-net/net'
import { onSessionOpen, session, type Session } from '../vault/session'
import { DownloadWatcher } from './watcher'

const PREFS_FILE = 'get-pdfs.json'
/** An opened page stays the likely owner of the next unmatched download for this long. */
const GUESS_MS = 20 * 60_000
/** Errors that mean every further lookup would fail too, so the run stops. */
const STOPPERS = new Set(['needs-email', 'offline', 'rate-limited'])

let progress: FreeFindProgress | null = null
let stopRequested = false
let watcher: DownloadWatcher | null = null
let watchedProject: string | null = null
let lastOpened: { id: string; at: number } | null = null

async function projectPapers(projectId: string): Promise<{ s: Session; papers: Paper[] }> {
  const s = session()
  await s.index.idle()
  return { s, papers: s.index.entities('paper').filter((p) => p.projects[projectId]) }
}

async function missing(projectId: string): Promise<MissingPdf[]> {
  const { s, papers } = await projectPapers(projectId)
  const codes = new Map(s.vault.manifest.researchQuestions.map((q) => [q.id, q.code]))
  return missingPdfQueue(
    papers,
    projectId,
    (id) => existsSync(attachmentFile(s.info.path, id)),
    codes,
  )
}

const watchState = async (): Promise<WatchState> => ({
  folder: watcher?.folder ?? (await folder()),
  watching: watcher?.watching ?? false,
  unmatched: (watcher?.unmatched ?? []).map(({ token, fileName, guess }) => ({
    token,
    fileName,
    guess,
  })),
  attached: watcher?.attached ?? [],
  problem: watcher?.problem ?? null,
})

async function folder(): Promise<string> {
  const prefs = await readJson<{ folder?: string }>(PREFS_FILE, {})
  return prefs.folder && existsSync(prefs.folder) ? prefs.folder : app.getPath('downloads')
}

function newWatcher(dir: string, projectId: string): DownloadWatcher {
  const started = session()
  return new DownloadWatcher(dir, {
    candidates: async () => (session() === started ? missing(projectId) : []),
    attach: (paperId, bytes) => writeAttachment(started.info.path, paperId, bytes, false),
    guess: () => (lastOpened && Date.now() - lastOpened.at < GUESS_MS ? lastOpened.id : null),
    changed: () => undefined, // the screen polls watchState
  })
}

export const getPdfs: StrataApi['getPdfs'] = {
  missing,

  async findFree(projectId) {
    if (progress?.running) return progress
    await refreshEmail()
    const started = session()
    const queue = await missing(projectId)
    const byId = new Map((await projectPapers(projectId)).papers.map((p) => [p.id, p]))
    stopRequested = false
    const run: FreeFindProgress = {
      running: true,
      done: 0,
      total: queue.length,
      found: 0,
      current: null,
      stopped: null,
    }
    progress = run
    try {
      for (const item of queue) {
        if (stopRequested || session() !== started) break
        run.current = item.title
        const paper = byId.get(item.id)!
        const found = await net.findPdfs(paper)
        let error: NetError | null = found.ok ? null : found.error
        if (found.ok) {
          const pdf = await net.downloadFirstPdf(found.value, () => undefined)
          if (pdf.ok && (await writeAttachment(started.info.path, item.id, pdf.value.bytes, false)))
            run.found++
          else if (!pdf.ok && pdf.error.kind === 'offline') error = pdf.error
        }
        run.done++
        if (error && STOPPERS.has(error.kind)) {
          run.stopped = error
          break
        }
      }
    } finally {
      run.running = false
      run.current = null
    }
    return run
  },
  freeProgress: async () => progress,
  stopFree: async () => void (stopRequested = true),

  async openPage(paperId) {
    const { index } = session()
    await index.idle()
    const paper = index.entities('paper').find((p) => p.id === paperId)
    const url = paper && paperPageUrl(paper)
    if (!url) return false
    lastOpened = { id: paperId, at: Date.now() }
    await shell.openExternal(url)
    return true
  },

  async watch(projectId) {
    watcher?.stop()
    watchedProject = projectId
    watcher = newWatcher(await folder(), projectId)
    watcher.start()
    return watchState()
  },
  async unwatch() {
    watcher?.stop()
    return watchState()
  },
  watchState,

  async chooseFolder() {
    const win = BrowserWindow.getFocusedWindow() ?? undefined
    const opts = {
      title: 'Folder your browser saves PDFs to',
      defaultPath: await folder(),
      properties: ['openDirectory' as const],
    }
    const result = await (win ? dialog.showOpenDialog(win, opts) : dialog.showOpenDialog(opts))
    const chosen = result.canceled ? null : result.filePaths[0]
    if (chosen) {
      await writeJson(PREFS_FILE, { folder: chosen })
      if (watcher?.watching && watchedProject) {
        watcher.stop()
        watcher = newWatcher(chosen, watchedProject)
        watcher.start()
      }
    }
    return watchState()
  },

  async assign(token, paperId) {
    if (!watcher) return { ok: false, reason: 'Not watching for PDFs' }
    const problem = await watcher.assign(token, paperId)
    return problem ? { ok: false, reason: problem } : { ok: true }
  },
}

export const handlers: Handlers = { getPdfs }

/** A new project means new papers: stop watching for the old one's. */
export function setup(): void {
  onSessionOpen(() => {
    watcher?.stop()
    watcher = null
    watchedProject = null
    progress = null
    lastOpened = null
  })
}
