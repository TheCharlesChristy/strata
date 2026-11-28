// Bundles the connector and every dependency into one standalone file, so it runs from the repo with
// node and from the packaged desktop app (which ships this file and runs it with its own Electron).
import { build } from 'esbuild'

await build({
  entryPoints: ['src/main.ts'],
  outfile: 'dist/strata-mcp.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  // Bundled CommonJS packages (yaml, citation-js) call require(); give the ES module one.
  banner: {
    js: "#!/usr/bin/env node\nimport { createRequire as __strataRequire } from 'node:module';\nconst require = __strataRequire(import.meta.url);",
  },
  logLevel: 'warning',
})
