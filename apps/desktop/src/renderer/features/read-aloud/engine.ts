import { createStore } from '../../lib/store'
import type { FromWorker, ToWorker } from './protocol'
import { sentences } from './text'

export interface Speech {
  status: 'idle' | 'loading' | 'playing' | 'paused'
  /** Who started it (e.g. `reader:<paperId>`); their controls show the state. */
  owner: string | null
  /** What is being read, for the mini player. */
  title: string
  /** Model download progress 0..1 while loading, when the size is known. */
  progress: number | null
  /** The sentence being spoken. */
  sentence: string | null
}

const IDLE: Speech = { status: 'idle', owner: null, title: '', progress: null, sentence: null }
export const speech = createStore<Speech>(IDLE)
const patch = (p: Partial<Speech>) => speech.set((s) => ({ ...s, ...p }))

/** Sentences generated ahead of playback: enough to hide generation time, little memory. */
const AHEAD = 2

let worker: Worker | null = null
const send = (m: ToWorker) => worker!.postMessage(m)

/** One read-through; replaced (and its late audio ignored) when another starts or it stops. */
interface Run {
  parts: string[]
  next: number // next sentence to request
  pending: number | null // request id in flight
  scheduled: number // sentences handed to the audio clock
  ended: number // sentences finished playing
  ctx: AudioContext
  at: number // audio-clock time where the next sentence starts
  voice: string
  speed: number
  onError(message: string): void
}
let run: Run | null = null
let ids = 0

function ensureWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('./tts.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
    if (data.type === 'progress')
      patch({ progress: data.total > 0 ? data.loaded / data.total : null })
    else if (data.type === 'audio') play(data.id, data.samples, data.rate)
    else if (data.type === 'error') {
      const r = run
      stop()
      r?.onError(data.message)
    }
  }
  return worker
}

/**
 * Reads `text` aloud with the on-device voice model, replacing anything already playing. The first
 * use downloads the model (progress shows in `speech`).
 */
export function speak(
  owner: string,
  title: string,
  text: string,
  opts: { voice: string; speed: number; onError(message: string): void },
): void {
  stop()
  const parts = sentences(text)
  if (!parts.length) return
  ensureWorker()
  run = {
    parts,
    next: 0,
    pending: null,
    scheduled: 0,
    ended: 0,
    ctx: new AudioContext(),
    at: 0,
    ...opts,
  }
  speech.set({ ...IDLE, status: 'loading', owner, title })
  request(run)
}

function request(r: Run) {
  if (r !== run || r.pending !== null || r.next >= r.parts.length) return
  if (r.scheduled - r.ended >= AHEAD) return
  r.pending = ++ids
  send({ type: 'say', id: r.pending, text: r.parts[r.next]!, voice: r.voice, speed: r.speed })
}

function play(id: number, samples: Float32Array, rate: number) {
  const r = run
  if (!r || id !== r.pending) return // a stopped run's late audio
  r.pending = null
  const index = r.next++
  const buffer = r.ctx.createBuffer(1, samples.length, rate)
  buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0)
  const source = r.ctx.createBufferSource()
  source.buffer = buffer
  source.connect(r.ctx.destination)
  r.at = Math.max(r.at, r.ctx.currentTime)
  source.start(r.at)
  r.at += buffer.duration
  r.scheduled++
  if (index === 0) patch({ status: 'playing', progress: null, sentence: r.parts[0]! })
  source.onended = () => {
    if (r !== run) return
    r.ended++
    if (r.ended === r.parts.length) return stop()
    patch({ sentence: r.parts[r.ended] ?? null })
    request(r)
  }
  request(r)
}

export function pause(): void {
  if (!run || speech.get().status !== 'playing') return
  void run.ctx.suspend()
  patch({ status: 'paused' })
}

export function resume(): void {
  if (!run || speech.get().status !== 'paused') return
  void run.ctx.resume()
  patch({ status: 'playing' })
}

export function stop(): void {
  if (run) void run.ctx.close()
  run = null
  speech.set(IDLE)
}
