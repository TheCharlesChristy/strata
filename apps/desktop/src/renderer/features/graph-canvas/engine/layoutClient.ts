import type { LayoutJob } from './layoutCore'
import type { WorkerIn, WorkerOut } from './layout.worker'

let worker: Worker | null = null
let jobId = 0
let listener: ((m: WorkerOut) => void) | null = null

function get(): Worker {
  if (!worker) {
    // Bundled by Vite as a same-origin script, so the production CSP (script-src 'self') allows it.
    worker = new Worker(new URL('./layout.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<WorkerOut>) => listener?.(e.data)
  }
  return worker
}

const send = (m: WorkerIn) => get().postMessage(m)

/**
 * Runs ForceAtlas2 in the worker; only one job runs at a time (a new one replaces the old).
 * `onFrame` fires at most once per animation frame with the latest positions. Returns a cancel function.
 */
export function runLayout(
  data: LayoutJob,
  onFrame: (xy: Float32Array) => void,
  onDone: () => void,
): () => void {
  const job = ++jobId
  let pending: Float32Array | null = null
  let raf = 0
  const flush = () => {
    raf = 0
    if (pending) onFrame(pending)
    pending = null
  }
  listener = (m) => {
    if (m.job !== job) return
    if (m.type === 'frame') {
      pending = m.xy
      raf ||= requestAnimationFrame(flush)
    } else {
      cancelAnimationFrame(raf)
      flush()
      listener = null
      onDone()
    }
  }
  send({ type: 'start', job, data })
  return () => {
    if (job !== jobId) return
    cancelAnimationFrame(raf)
    listener = null
    send({ type: 'cancel' })
  }
}
