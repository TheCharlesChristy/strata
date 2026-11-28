import type { Methods } from './util'

/** The page fetches the voice model through this scheme; main downloads and caches the files. */
export const MODEL_SCHEME = 'strata-models'

/** Kokoro-82M (Apache-2.0) as ONNX, and the quantised weights that run on any CPU. */
export const KOKORO_MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX'
export const KOKORO_DTYPE = 'q8'

/** English voices with the best grades on the model card; the first is the default. */
export const VOICES = [
  { id: 'af_heart', label: 'Heart (US, female)' },
  { id: 'af_bella', label: 'Bella (US, female)' },
  { id: 'am_michael', label: 'Michael (US, male)' },
  { id: 'am_fenrir', label: 'Fenrir (US, male)' },
  { id: 'bf_emma', label: 'Emma (UK, female)' },
  { id: 'bm_george', label: 'George (UK, male)' },
] as const

export type Voice = (typeof VOICES)[number]['id']

/** Owner: read-aloud. The on-device voice model's download cache. */
export interface SpeechApi {
  /** Bytes of voice model files downloaded so far (0 before first use). */
  cacheSize(): Promise<number>
  /** Deletes the downloaded model; it downloads again on next use. */
  clearCache(): Promise<void>
}

export const speechMethods: Methods<SpeechApi> = { cacheSize: true, clearCache: true }
