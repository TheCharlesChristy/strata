import { createStore } from '../../lib/store'
import type { FromWorker, ToWorker } from './protocol'
import type { Part } from './text'

export interface Speech {
  /** `waiting`: playing, but the next piece is still being generated. */
  status: 'idle' | 'loading' | 'playing' | 'paused' | 'waiting'
  /** Who started it (e.g. `reader:<paperId>`); their controls show the state. */
  owner: string | null
  /** What is being read, for the mini player. */
  title: string
  /** Model download/load progress 0..1 while loading, when the size is known. */
  progress: number | null
  /** The piece being spoken, its index and how many there are. */
  part: Part | null
  index: number
  total: number
  /** Pieces generated without a gap from the current one: the "buffered" part of the bar. */
  ready: number
}

const IDLE: Speech = {
  status: 'idle',
  owner: null,
  title: '',
  progress: null,
  part: null,
  index: 0,
  total: 0,
  ready: 0,
}
export const speech = createStore<Speech>(IDLE)
const patch = (p: Partial<Speech>) => speech.set((s) => ({ ...s, ...p }))

/** Pieces generated ahead of playback (about 1 MB of audio each). */
const AHEAD = 8
/**
 * Workers generating in parallel. One model run barely uses more than a core, so several workers
 * are what lets a slow CPU keep up with playback. Each holds its own copy of the model.
 */
const CORES = navigator.hardwareConcurrency || 4
const POOL = Math.max(1, Math.min(4, Math.floor(CORES / 3)))

/** One read-through; replaced (and its late audio ignored) when another starts or it stops. */
interface Run {
  parts: Part[]
  audio: (AudioBuffer | undefined)[]
  index: number
  source: AudioBufferSourceNode | null
  ctx: AudioContext
  voice: string
  speed: number
  onError(message: string): void
}
let run: Run | null = null

interface Slot {
  worker: Worker
  /** The piece this worker is generating, and for which run. */
  job: { id: number; run: Run; index: number } | null
}
const slots: Slot[] = []
let ids = 0

function addWorker(): void {
  const threads = Math.max(1, Math.floor(CORES / POOL / 2))
  const worker = new Worker(new URL('./tts.worker.ts', import.meta.url), {
    type: 'module',
    name: `tts:${threads}`,
  })
  const slot: Slot = { worker, job: null }
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    // The first worker has the model in memory: start the others now, so they load while it
    // generates the opening sentence rather than competing with its load.
    if (data.type === 'loaded') {
      while (slots.length < POOL) addWorker()
      return dispatch()
    }
    if (data.type === 'progress') {
      if (speech.get().status === 'loading')
        patch({ progress: data.total > 0 ? data.loaded / data.total : null })
      return
    }
    const job = slot.job
    slot.job = null
    const r = run
    if (data.type === 'error') {
      if (job && job.run === r) fail(data.message)
    } else if (r && job?.id === data.id && job.run === r) {
      const buffer = r.ctx.createBuffer(1, data.samples.length, data.rate)
      buffer.copyToChannel(data.samples as Float32Array<ArrayBuffer>, 0)
      r.audio[job.index] = buffer
      if (job.index === r.index && !r.source) play(r)
      else patch({ ready: readyCount(r) })
    }
    dispatch()
  }
  slots.push(slot)
}

const readyCount = (r: Run) => {
  let n = r.index
  while (n < r.parts.length && r.audio[n]) n++
  return n
}

/** Gives idle workers the next pieces that are neither generated nor in flight. */
function dispatch(): void {
  const r = run
  if (!r) return
  const busy = new Set(slots.flatMap((s) => (s.job?.run === r ? [s.job.index] : [])))
  const end = Math.min(r.parts.length, r.index + AHEAD)
  for (const slot of slots) {
    if (slot.job) continue
    let k = r.index
    while (k < end && (r.audio[k] || busy.has(k))) k++
    if (k >= end) return
    busy.add(k)
    slot.job = { id: ++ids, run: r, index: k }
    const msg: ToWorker = {
      type: 'say',
      id: slot.job.id,
      text: r.parts[k]!.text,
      voice: r.voice,
      speed: r.speed,
    }
    slot.worker.postMessage(msg)
  }
}

/** Plays the current piece if it is generated, else waits for it (`dispatch` asks for it). */
function play(r: Run): void {
  const status = speech.get().status
  const base = { part: r.parts[r.index]!, index: r.index, ready: readyCount(r) }
  const buffer = r.audio[r.index]
  if (!buffer) {
    r.source = null
    const next = status === 'paused' || status === 'loading' ? status : 'waiting'
    return patch({ ...base, status: next })
  }
  const source = r.ctx.createBufferSource()
  source.buffer = buffer
  source.connect(r.ctx.destination)
  source.onended = () => {
    if (r !== run || r.source !== source) return
    r.audio[r.index] = undefined // played; free it
    r.index++
    if (r.index >= r.parts.length) return stop()
    play(r)
    dispatch()
  }
  r.source = source
  source.start()
  patch({ ...base, status: status === 'paused' ? 'paused' : 'playing', progress: null })
}

/**
 * Reads `parts` aloud with the on-device voice model, replacing anything already playing. The first
 * use downloads the model (progress shows in `speech`).
 */
export function speak(
  owner: string,
  title: string,
  parts: Part[],
  opts: { voice: string; speed: number; onError(message: string): void },
): void {
  stop()
  if (!parts.length) return
  if (!slots.length) addWorker()
  run = { parts, audio: [], index: 0, source: null, ctx: new AudioContext(), ...opts }
  speech.set({ ...IDLE, status: 'loading', owner, title, total: parts.length, part: parts[0]! })
  dispatch()
}

/** Jumps to piece `k` (clamped); generation follows the new position. */
export function seek(k: number): void {
  const r = run
  if (!r) return
  const old = r.source
  r.source = null
  old?.stop()
  r.index = Math.max(0, Math.min(r.parts.length - 1, k))
  play(r)
  dispatch()
}

export const skip = (by: number): void => seek((run?.index ?? 0) + by)

export function pause(): void {
  const s = speech.get().status
  if (!run || (s !== 'playing' && s !== 'waiting')) return
  void run.ctx.suspend()
  patch({ status: 'paused' })
}

export function resume(): void {
  if (!run || speech.get().status !== 'paused') return
  void run.ctx.resume()
  patch({ status: run.source ? 'playing' : 'waiting' })
}

export function stop(): void {
  if (run) void run.ctx.close()
  run = null
  speech.set(IDLE)
}

function fail(message: string): void {
  const r = run
  stop()
  r?.onError(message)
}
