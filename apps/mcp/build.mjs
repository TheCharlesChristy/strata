// Bundles the connector (and the workspace packages it uses) into one file Claude can start with node.
// npm dependencies stay external and resolve from this folder's node_modules.
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import { URL } from 'node:url'

const { dependencies } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
)
await build({
  entryPoints: ['src/main.ts'],
  outfile: 'dist/strata-mcp.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: Object.keys(dependencies).filter((d) => !d.startsWith('@strata/')),
  // Bundled CommonJS packages (yaml, citation-js) call require(); give the ES module one.
  banner: {
    js: "#!/usr/bin/env node\nimport { createRequire as __strataRequire } from 'node:module';\nconst require = __strataRequire(import.meta.url);",
  },
  logLevel: 'warning',
})
