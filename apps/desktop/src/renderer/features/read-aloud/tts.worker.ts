/// <reference lib="webworker" />
// Runs Kokoro-82M off the UI thread: loads it once, then turns one sentence at a time into audio.
import { env } from '@huggingface/transformers'
import { KokoroTTS } from 'kokoro-js'
import wasm from '@ort-dist/ort-wasm-simd-threaded.jsep.wasm?url'
import mjs from '@ort-dist/ort-wasm-simd-threaded.jsep.mjs?url'
import { KOKORO_DTYPE, KOKORO_MODEL, MODEL_SCHEME } from '@shared/api/speech'
import type { FromWorker, ToWorker } from './protocol'

const HUB = 'https://huggingface.co/'
const LOCAL = `${MODEL_SCHEME}://hf/`
const post = (m: FromWorker, transfer: Transferable[] = []) => self.postMessage(m, transfer)

// Everything the model needs comes through main's cache (see main/features/speech), never the web.
env.remoteHost = LOCAL
env.allowLocalModels = false
env.useBrowserCache = false
const onnx = env.backends.onnx.wasm!
onnx.wasmPaths = { wasm, mjs }
onnx.proxy = false
// The page runs several of these workers; it gives each its share of the cores in the name.
onnx.numThreads = Number(self.name.split(':')[1]) || 1

// Routes Hub URLs (kokoro-js fetches voices from a fixed one) through the cache, and counts the
// bytes of each file so the first use can show download progress.
const files = new Map<string, { loaded: number; total: number }>()
const progress = () => {
  let loaded = 0
  let total = 0
  for (const f of files.values()) {
    loaded += f.loaded
    total += f.total
  }
  post({ type: 'progress', loaded, total })
}
const plainFetch = self.fetch.bind(self)
self.fetch = async (input, init) => {
  const asked = input instanceof Request ? input.url : String(input)
  const url = asked.startsWith(HUB) ? LOCAL + asked.slice(HUB.length) : asked
  const res = await plainFetch(url, init)
  if (!url.startsWith(LOCAL) || !res.ok || !res.body) return res
  const file = { loaded: 0, total: Number(res.headers.get('x-strata-size')) || 0 }
  files.set(url, file)
  const counted = res.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, out) {
        file.loaded += chunk.byteLength
        progress()
        out.enqueue(chunk)
      },
    }),
  )
  return new Response(counted, { status: res.status, headers: res.headers })
}

let model: Promise<KokoroTTS> | null = null
const load = () =>
  (model ??= KokoroTTS.from_pretrained(KOKORO_MODEL, { dtype: KOKORO_DTYPE, device: 'wasm' })
    .then((tts) => (post({ type: 'loaded' }), tts))
    .catch((e: unknown) => {
      model = null // let the next request try again (e.g. after going back online)
      throw e
    }))

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  try {
    const tts = await load()
    const audio = await tts.generate(data.text, { voice: data.voice as never, speed: data.speed })
    const samples = audio.audio as Float32Array
    post({ type: 'audio', id: data.id, samples, rate: audio.sampling_rate }, [samples.buffer])
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e) })
  }
}
