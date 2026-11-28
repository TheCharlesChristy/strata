import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'

const CSP = [
  "default-src 'self'",
  // WebAssembly for the on-device voice model (read aloud).
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  // strata-models: is main's cache of the voice model files (main/features/speech).
  "connect-src 'self' strata-models:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

/** Production builds carry a strict CSP; the dev server needs inline HMR scripts. */
const csp = (): Plugin => ({
  name: 'strata-csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace(
      '<head>',
      `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
    ),
})

/**
 * Main and preload bundle every dependency (electron and Node built-ins stay external), so the
 * packaged app needs no node_modules: electron-builder ships only `out/`. This keeps packaging
 * independent of pnpm's symlinked layout and identical on every platform.
 */
// The ONNX runtime WASM matching the transformers.js that kokoro-js runs on; shipped with the app
// rather than fetched from a CDN at runtime.
const ortDist = dirname(createRequire(import.meta.url).resolve('@huggingface/transformers'))
const empty = resolve('src/renderer/lib/empty.ts')

export default defineConfig({
  main: { build: { externalizeDeps: false } },
  preload: { build: { externalizeDeps: false } },
  renderer: {
    resolve: {
      alias: [
        { find: '@shared', replacement: resolve('src/shared') },
        { find: '@ort-dist', replacement: ortDist },
        // kokoro-js reads voices with fs in Node and falls back to fetch in the browser.
        { find: /^(path|fs\/promises)$/, replacement: empty },
      ],
    },
    plugins: [react(), csp()],
    worker: { format: 'es' },
    // The same isolation headers main sends for app:// (see src/main/schemes.ts).
    server: {
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      },
    },
  },
})
