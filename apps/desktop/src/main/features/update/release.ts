// Pure helpers for the updater: no network, no file system, so they are easy to test.
import type { InstallKind } from '../../../shared/api/update'

/** Where releases are published. STRATA_UPDATE_REPO overrides it (tests, forks). */
export const REPO = process.env['STRATA_UPDATE_REPO'] ?? 'TheCharlesChristy/strata'

export interface ReleaseAsset {
  id: number
  name: string
  /** API URL; with `Accept: application/octet-stream` it serves the file (private repos too). */
  url: string
}

export interface Release {
  tag_name: string
  html_url: string
  draft?: boolean
  prerelease?: boolean
  assets: ReleaseAsset[]
}

/** "v1.2.3" or "1.2.3" as numbers; anything after a "-" (pre-release) is ignored. */
export function parseVersion(v: string): number[] {
  return v
    .trim()
    .replace(/^v/i, '')
    .split('-')[0]!
    .split('.')
    .map((n) => Number.parseInt(n, 10) || 0)
}

/** Negative when a is older than b, positive when newer, 0 when the same. */
export function compareVersions(a: string, b: string): number {
  const x = parseVersion(a)
  const y = parseVersion(b)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d) return d
  }
  return 0
}

/** The release file that fits this install, or null when the release has none. */
export function pickAsset(release: Release, kind: InstallKind): ReleaseAsset | null {
  const ext = kind === 'deb' ? /\.deb$/i : kind === 'appimage' ? /\.AppImage$/i : null
  if (!ext) return null
  const arch = process.arch === 'arm64' ? /(arm64|aarch64)/i : /(amd64|x86_64|x64)/i
  const fits = release.assets.filter((a) => ext.test(a.name))
  return fits.find((a) => arch.test(a.name)) ?? fits[0] ?? null
}

/** How this copy runs: an AppImage sets $APPIMAGE; a packaged Linux build is otherwise the .deb. */
export function detectInstallKind(
  env: NodeJS.ProcessEnv,
  packaged: boolean,
  platform: NodeJS.Platform,
): InstallKind {
  if (env['APPIMAGE']) return 'appimage'
  if (packaged && platform === 'linux') return 'deb'
  return 'source'
}

/** What to tell the user when GitHub says no. */
export function explainHttp(status: number, hasToken: boolean): string {
  if ((status === 404 || status === 401 || status === 403) && !hasToken)
    return 'Could not see Strata releases. The repository is private, so sign in once with the GitHub CLI (gh auth login) or set GH_TOKEN, then try again.'
  if (status === 404) return 'No Strata release was found yet.'
  if (status === 401 || status === 403)
    return 'GitHub refused the request. Check that your GitHub sign-in (gh auth login or GH_TOKEN) can read the Strata repository.'
  return `GitHub answered with an error (${status}). Try again later.`
}

/** The words after the app on the command line, without Chromium/Electron switches. */
export function cliArgs(argv: readonly string[], packaged: boolean): string[] {
  // Packaged: [strata, ...args]. Dev: [electron, <app dir>, ...args].
  return argv.slice(packaged ? 1 : 2).filter((a) => !a.startsWith('-') || a === '--check')
}
