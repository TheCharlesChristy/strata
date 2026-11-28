import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { dirSize, dropPartials, modelPath, serveModelFile } from './cache'

const BASE = 'strata-models://hf/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/'

describe('modelPath', () => {
  it('accepts files of the Kokoro repo only', () => {
    expect(modelPath(BASE + 'onnx/model_quantized.onnx')).toBe(
      'onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/onnx/model_quantized.onnx',
    )
    expect(modelPath(BASE + 'voices/af_heart.bin')).not.toBeNull()
    expect(modelPath('strata-models://hf/other/repo/resolve/main/x.onnx')).toBeNull()
    expect(
      modelPath('strata-models://evil/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/a'),
    ).toBeNull()
    expect(modelPath(BASE + '%2E%2E/%2E%2E/secrets.json')).toBeNull()
    expect(modelPath(BASE + '.hidden')).toBeNull()
  })
})

describe('serveModelFile', () => {
  let dir: string
  beforeEach(async () => void (dir = await mkdtemp(join(tmpdir(), 'strata-models-'))))
  afterEach(() => rm(dir, { recursive: true, force: true }))

  it('downloads once, then serves from disk', async () => {
    const calls: string[] = []
    const get = async (url: string) => {
      calls.push(url)
      return new Response('{"a":1}', { headers: { 'content-length': '7' } })
    }
    const first = await serveModelFile(dir, BASE + 'config.json', get)
    expect(await first.text()).toBe('{"a":1}')
    expect(first.headers.get('x-strata-size')).toBe('7')
    // The disk copy is written in the background; wait for it.
    const file = join(dir, 'onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/config.json')
    for (let i = 0; i < 50 && !(await readFile(file).catch(() => null)); i++)
      await new Promise((r) => setTimeout(r, 10))

    const second = await serveModelFile(dir, BASE + 'config.json', get)
    expect(await second.text()).toBe('{"a":1}')
    expect(calls).toEqual([
      'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/config.json',
    ])
    expect(await dirSize(dir)).toBe(7)
  })

  it('ignores and clears downloads left unfinished', async () => {
    const { mkdir, writeFile } = await import('node:fs/promises')
    await mkdir(join(dir, 'a'))
    await writeFile(join(dir, 'a', 'model.onnx.1.2.part'), 'half')
    await writeFile(join(dir, 'a', 'config.json'), '{}')
    expect(await dirSize(dir)).toBe(2)
    await dropPartials(dir)
    expect(await readFile(join(dir, 'a', 'model.onnx.1.2.part')).catch(() => null)).toBeNull()
  })

  it('refuses other paths and reports upstream failures', async () => {
    const get = async () => new Response('nope', { status: 500 })
    expect((await serveModelFile(dir, 'strata-models://hf/x/y', get)).status).toBe(404)
    expect((await serveModelFile(dir, BASE + 'config.json', get)).status).toBe(502)
    expect(await dirSize(dir)).toBe(0)
  })
})
