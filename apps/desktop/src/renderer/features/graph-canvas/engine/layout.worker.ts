import { Layout, type LayoutJob } from './layoutCore'

/** Iterations between two frames posted to the UI thread. */
const CHUNK = 8

export type WorkerIn = { type: 'start'; job: number; data: LayoutJob } | { type: 'cancel' }
export type WorkerOut =
  { type: 'frame'; job: number; xy: Float32Array } | { type: 'done'; job: number }

interface WorkerScope {
  onmessage: ((e: MessageEvent<WorkerIn>) => void) | null
  postMessage(message: WorkerOut, transfer: Transferable[]): void
}
const scope = self as unknown as WorkerScope

let current = 0

scope.onmessage = async ({ data: msg }) => {
  const mine = ++current // a newer message (start or cancel) stops this run
  if (msg.type === 'cancel') return
  const layout = new Layout(msg.data)
  for (let done = 0; done < msg.data.iterations && mine === current;) {
    const n = Math.min(CHUNK, msg.data.iterations - done)
    const xy = layout.step(n)
    done += n
    if (mine !== current) return
    scope.postMessage({ type: 'frame', job: msg.job, xy }, [xy.buffer])
    await new Promise((r) => setTimeout(r)) // lets a cancel message in
  }
  if (mine === current) scope.postMessage({ type: 'done', job: msg.job }, [])
}
