import type { MissingPdf, NetError, PdfMatch } from '@strata/core'
import type { Methods } from './util'

export type { MissingPdf } from '@strata/core'

/** Progress of "Find free PDFs" (poll it while it runs). */
export interface FreeFindProgress {
  running: boolean
  done: number
  total: number
  found: number
  /** Title of the paper being looked up now. */
  current: string | null
  /** Why the run stopped early (no contact email, offline, rate-limited); null otherwise. */
  stopped: NetError | null
}

/** A PDF in the watched folder that we could not match to a paper on our own. */
export interface UnmatchedPdf {
  token: string
  fileName: string
  /** The paper whose page was opened last: the likely answer, preselected in the UI. */
  guess: string | null
}

/** A PDF the watcher attached. */
export interface AttachedPdf {
  paperId: string
  title: string
  fileName: string
  by: PdfMatch['by'] | 'you'
}

export interface WatchState {
  /** The folder watched for new PDFs (the system Downloads folder unless the user picked another). */
  folder: string
  watching: boolean
  unmatched: UnmatchedPdf[]
  /** Newest first, this session only. */
  attached: AttachedPdf[]
  /** Last problem the watcher hit (e.g. the folder vanished); null when all is well. */
  problem: string | null
}

export type AssignResult = { ok: true } | { ok: false; reason: string }

/**
 * Owner: get-pdfs. Fills in missing PDFs in two steps. First, legal open-access copies are fetched
 * automatically (Unpaywall, OpenAlex, arXiv). Then, for the rest, the user opens each paper's page in
 * their own browser, signs in (e.g. with a university login) and saves the PDF; Strata watches the
 * Downloads folder, matches each new PDF to its paper and attaches it. Strata never signs in to a
 * publisher or downloads from one by itself.
 */
export interface GetPdfsApi {
  /** The project's papers without a PDF, most important first. */
  missing(projectId: string): Promise<MissingPdf[]>
  /** Starts fetching open-access PDFs for every missing paper; resolves when the run ends. */
  findFree(projectId: string): Promise<FreeFindProgress>
  freeProgress(): Promise<FreeFindProgress | null>
  /** Stops a running `findFree` after the paper it is on. */
  stopFree(): Promise<void>
  /** Opens the paper's page in the system browser and remembers it as the likely next download. */
  openPage(paperId: string): Promise<boolean>
  /** Starts watching the folder for new PDFs belonging to the project's missing papers. */
  watch(projectId: string): Promise<WatchState>
  unwatch(): Promise<WatchState>
  watchState(): Promise<WatchState>
  /** Lets the user pick another folder to watch (keeps the current one if they cancel). */
  chooseFolder(): Promise<WatchState>
  /** Attaches an unmatched PDF to `paperId`, or with null leaves the file alone and forgets it. */
  assign(token: string, paperId: string | null): Promise<AssignResult>
}

export const getPdfsMethods: Methods<GetPdfsApi> = {
  missing: true,
  findFree: true,
  freeProgress: true,
  stopFree: true,
  openPage: true,
  watch: true,
  unwatch: true,
  watchState: true,
  chooseFolder: true,
  assign: true,
}
