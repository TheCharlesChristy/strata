import { fail, ok, type NetEnv, type NetResult } from './types'

export interface HttpOptions {
  timeoutMs?: number
  /** Minimum gap between requests to one host. */
  intervalMs?: (host: string) => number
  cacheTtlMs?: number
  cacheSize?: number
}

export interface Http {
  /** GET a text body: throttled per host, timed out, cached; failures are typed, never thrown. */
  get(url: string): Promise<NetResult<string>>
  getJson<T>(url: string): Promise<NetResult<T>>
}

const hostOf = (url: string) => /^https?:\/\/([^/]+)/.exec(url)?.[1] ?? url

/** arXiv asks for one request every 3 s, Semantic Scholar (without a key) one a second; the others tolerate a few per second. */
const defaultInterval = (host: string) =>
  host.endsWith('arxiv.org') ? 3000 : host.endsWith('semanticscholar.org') ? 1100 : 150

/** Maps a failed request to a typed error. Shared with the PDF download. */
export function requestError(e: unknown): NetResult<never> {
  return (e as Error).name === 'TimeoutError'
    ? fail('timeout', 'The service took too long to answer')
    : fail('offline', 'Could not reach the service; check your connection')
}

/** Maps a non-success status to a typed error. */
export function statusError(status: number, url: string): NetResult<never> {
  if (status === 404) return fail('not-found', `Not found: ${url}`)
  if (status === 429)
    return fail('rate-limited', 'The service asked us to slow down; try again shortly')
  return fail('http', `Request failed (${status})`)
}

export function createHttp(env: NetEnv, opts: HttpOptions = {}): Http {
  const {
    timeoutMs = 15_000,
    intervalMs = defaultInterval,
    cacheTtlMs = 600_000,
    cacheSize = 200,
  } = opts
  const nextFree = new Map<string, number>()
  const cache = new Map<string, { at: number; body: string }>()

  async function get(url: string): Promise<NetResult<string>> {
    const hit = cache.get(url)
    if (hit && env.now() - hit.at < cacheTtlMs) return ok(hit.body)
    const host = hostOf(url)
    const start = Math.max(env.now(), nextFree.get(host) ?? 0)
    nextFree.set(host, start + intervalMs(host))
    if (start > env.now()) await env.sleep(start - env.now())
    try {
      const res = await env.fetch(url, { timeoutMs })
      if (!res.ok) return statusError(res.status, url)
      const body = await res.text()
      cache.set(url, { at: env.now(), body })
      if (cache.size > cacheSize) cache.delete(cache.keys().next().value!)
      return ok(body)
    } catch (e) {
      return requestError(e)
    }
  }

  return {
    get,
    async getJson<T>(url: string) {
      const res = await get(url)
      if (!res.ok) return res
      try {
        return ok(JSON.parse(res.value) as T)
      } catch {
        return fail('invalid', 'The service returned something unreadable')
      }
    },
  }
}
