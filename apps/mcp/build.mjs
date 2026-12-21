// Bundles the connector (and the workspace packages it uses) into one file Claude can start with node.
// npm dependencies stay external and resolve from this folder's node_modules, unless `--standalone`
// is passed: that bundles everything into dist-standalone/, which the desktop app ships so the
// connector works from an installed copy with nothing but Node.js.
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import { argv } from 'node:process'
import { URL } from 'node:url'

const { dependencies } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
)
const standalone = argv.includes('--standalone')
await build({
  entryPoints: ['src/main.ts'],
  outfile: standalone ? 'dist-standalone/strata-mcp.mjs' : 'dist/strata-mcp.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: standalone ? [] : Object.keys(dependencies).filter((d) => !d.startsWith('@strata/')),
  // Bundled CommonJS packages (yaml, citation-js) call require(); give the ES module one.
  banner: {
    js: "#!/usr/bin/env node\nimport { createRequire as __strataRequire } from 'node:module';\nconst require = __strataRequire(import.meta.url);",
  },
  logLevel: 'warning',
})
