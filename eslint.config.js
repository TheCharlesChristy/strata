import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'

const ban = (...names) => ({
  'no-restricted-imports': ['error', { patterns: names }],
})

export default tseslint.config(
  {
    ignores: [
      '**/out/**',
      '**/dist/**',
      '**/dist-standalone/**',
      '**/node_modules/**',
      '.claude/**',
      '**/test-results/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  // packages/core is platform-free: no Electron, React or Node built-ins.
  { files: ['packages/core/**'], rules: ban('electron', 'react', 'react-dom', 'node:*') },
  // Test helpers may use node:sqlite for an in-memory index.
  { files: ['packages/core/src/testing/**'], rules: { 'no-restricted-imports': 'off' } },
  // The renderer reaches main only through window.strata.
  {
    files: ['apps/desktop/src/renderer/**'],
    rules: ban('electron', 'node:*', '**/main/**', '**/preload/**'),
  },
  // Features never import each other; they talk through the command registry.
  {
    files: ['apps/desktop/src/renderer/features/**'],
    rules: ban('electron', 'node:*', '**/main/**', '**/features/*/**'),
  },
)
