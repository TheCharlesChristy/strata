/** Messages between the page and the speech worker. */
export type ToWorker = { type: 'say'; id: number; text: string; voice: string; speed: number }

export type FromWorker =
  | { type: 'progress'; loaded: number; total: number }
  | { type: 'loaded' }
  | { type: 'audio'; id: number; samples: Float32Array; rate: number }
  | { type: 'error'; message: string }
