import { createReadStream, createWriteStream } from 'node:fs'
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { KOKORO_MODEL } from '../../../shared/api/speech'

const HOST = 'https://huggingface.co/'
// The page is cross-origin isolated (see schemes.ts), so these responses must opt in to it.
const CORS = {
  'access-control-allow-origin': '*',
  'cross-origin-resource-policy': 'cross-origin',
  'access-control-expose-headers': 'x-strata-size',
}

/**
 * The Hub path a `strata-models://hf/<path>` request asks for, or null. Only files of the Kokoro
 * repo are served, so the scheme cannot be used to fetch anything else.
 */
export function modelPath(url: string): string | null {
  const u = new URL(url)
  const path = decodeURIComponent(u.pathname.slice(1))
  const prefix = `${KOKORO_MODEL}/resolve/main/`
  if (u.host !== 'hf' || !path.startsWith(prefix)) return null
  const rest = path.slice(prefix.length)
  return /^(?:[\w-][\w.-]*\/)*[\w-][\w.-]*$/.test(rest) && !rest.includes('..') ? path : null
}

/**
 * Serves one model file from `dir`, downloading it from the Hugging Face Hub on first use. The
 * download streams to the page (so it can show progress) and to disk at the same time.
 */
export async function serveModelFile(
  dir: string,
  url: string,
  get: (url: string) => Promise<Response> = (u) => fetch(u),
): Promise<Response> {
  const path = modelPath(url)
  if (!path) return new Response('Not found', { status: 404, headers: CORS })
  const file = join(dir, path)
  const cached = await stat(file).catch(() => null)
  if (cached?.isFile())
    return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, {
      headers: { ...CORS, 'x-strata-size': String(cached.size) },
    })

  const res = await get(HOST + path)
  if (!res.ok || !res.body)
    return new Response(null, { status: res.status === 404 ? 404 : 502, headers: CORS })
  const [toDisk, toPage] = res.body.tee()
  void save(toDisk, file)
  // Electron drops content-length from streamed protocol responses; the page reads this instead.
  const length = res.headers.get('content-length')
  return new Response(toPage, {
    headers: { ...CORS, ...(length ? { 'x-strata-size': length } : {}) },
  })
}

/** Writes beside the target and renames when complete, so a broken download is never served. */
async function save(body: ReadableStream<Uint8Array>, file: string): Promise<void> {
  const part = `${file}.${process.pid}.${Date.now()}.part`
  try {
    await mkdir(dirname(file), { recursive: true })
    await pipeline(Readable.fromWeb(body as never), createWriteStream(part))
    await rename(part, file)
  } catch {
    await rm(part, { force: true })
  }
}

const files = async (dir: string) =>
  (await readdir(dir, { withFileTypes: true, recursive: true }).catch(() => []))
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name))

/** Total bytes of finished downloads under `dir` (0 when it does not exist). */
export async function dirSize(dir: string): Promise<number> {
  const done = (await files(dir)).filter((f) => !f.endsWith('.part'))
  const sizes = await Promise.all(done.map((f) => stat(f).then((s) => s.size)))
  return sizes.reduce((a, b) => a + b, 0)
}

/** Deletes downloads left unfinished when the app quit mid-way. */
export async function dropPartials(dir: string): Promise<void> {
  const partial = (await files(dir)).filter((f) => f.endsWith('.part'))
  await Promise.all(partial.map((f) => rm(f, { force: true })))
}
