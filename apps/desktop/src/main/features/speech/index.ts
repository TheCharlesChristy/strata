import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { app, net, protocol } from 'electron'
import { privilegedScheme } from '../../schemes'
import type { Handlers } from '../../ipc'
import { MODEL_SCHEME } from '../../../shared/api/speech'
import { dirSize, dropPartials, serveModelFile } from './cache'

// Read aloud runs Kokoro in the renderer. Its files come through this scheme: main fetches them from
// the Hugging Face Hub once, keeps them in userData, and the renderer's CSP stays closed to the web.
// Privileged schemes must be declared before the app is ready, so this runs at import.
privilegedScheme({
  scheme: MODEL_SCHEME,
  privileges: {
    standard: true,
    secure: true,
    supportFetchAPI: true,
    corsEnabled: true,
    stream: true,
  },
})

const cacheDir = () => join(app.getPath('userData'), 'models')

export function setup(): void {
  void dropPartials(cacheDir())
  protocol.handle(MODEL_SCHEME, (req) =>
    serveModelFile(cacheDir(), req.url, (url) => net.fetch(url)),
  )
}

export const handlers: Handlers = {
  speech: {
    cacheSize: () => dirSize(cacheDir()),
    clearCache: () => rm(cacheDir(), { recursive: true, force: true }),
  },
}
