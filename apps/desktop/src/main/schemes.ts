import { join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { net, protocol, type CustomScheme } from 'electron'

const all: CustomScheme[] = []

/**
 * Declares a privileged scheme. Electron keeps only the last registerSchemesAsPrivileged call, so
 * every scheme goes through here; call it at import time, before the app is ready.
 */
export function privilegedScheme(scheme: CustomScheme): void {
  all.push(scheme)
  protocol.registerSchemesAsPrivileged(all)
}

/** The packaged page's origin. */
export const APP_ORIGIN = 'app://strata'

/**
 * Isolation headers: they make the page cross-origin isolated, which WebAssembly threads need (the
 * read-aloud voice model is several times faster with them). A file:// page cannot send headers.
 */
export const ISOLATION = {
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-embedder-policy': 'require-corp',
}

privilegedScheme({
  scheme: 'app',
  privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true },
})

/** Serves the built renderer (`dir`) at app://strata/ with the isolation headers. */
export function serveApp(dir: string): void {
  const root = normalize(dir + sep)
  protocol.handle('app', async (req) => {
    const { host, pathname } = new URL(req.url)
    const file = normalize(join(root, decodeURIComponent(pathname)))
    if (host !== 'strata' || !file.startsWith(root)) return new Response(null, { status: 404 })
    const res = await net.fetch(pathToFileURL(file).toString())
    const headers = new Headers(res.headers)
    for (const [k, v] of Object.entries(ISOLATION)) headers.set(k, v)
    return new Response(res.body, { status: res.status, headers })
  })
}
