// Checks GitHub for a newer Strata release, downloads it and puts it in place.
// Used by Settings (through IPC) and by `strata update` on the command line.
import { execFile, spawn } from 'node:child_process'
import { chmod, mkdtemp, readFile, rename, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { app } from 'electron'
import type { InstallKind, InstallResult, UpdateInfo } from '../../../shared/api/update'
import {
  REPO,
  compareVersions,
  detectInstallKind,
  explainHttp,
  pickAsset,
  type Release,
} from './release'

const run = promisify(execFile)
/** STRATA_UPDATE_API points the updater at a stand-in server (tests only). */
const API = process.env['STRATA_UPDATE_API'] ?? 'https://api.github.com'

/** A token for the (private) release, if the user has one: GH_TOKEN, GITHUB_TOKEN, then `gh`. */
async function token(): Promise<string | null> {
  const env = process.env['GH_TOKEN'] || process.env['GITHUB_TOKEN']
  if (env) return env
  try {
    const { stdout } = await run('gh', ['auth', 'token'], { timeout: 5000 })
    return stdout.trim() || null
  } catch {
    return null
  }
}

const headers = (auth: string | null, accept = 'application/vnd.github+json') => ({
  Accept: accept,
  'User-Agent': 'Strata-updater',
  'X-GitHub-Api-Version': '2022-11-28',
  ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
})

export const installKind = (): InstallKind =>
  detectInstallKind(process.env, app.isPackaged, process.platform)

/** The newest published release, or a plain-words reason why it could not be read. */
async function latestRelease(): Promise<{ release: Release; auth: string | null }> {
  const auth = await token()
  let res: Response
  try {
    res = await fetch(`${API}/repos/${REPO}/releases/latest`, { headers: headers(auth) })
  } catch {
    throw new Error('Could not reach GitHub. Check your internet connection.')
  }
  if (!res.ok) throw new Error(explainHttp(res.status, !!auth))
  return { release: (await res.json()) as Release, auth }
}

export async function check(auto = false): Promise<UpdateInfo> {
  const current = app.getVersion()
  const kind = installKind()
  if (auto && kind === 'source')
    return { current, latest: null, available: false, installKind: kind, url: null, error: null }
  try {
    const { release } = await latestRelease()
    const latest = release.tag_name.replace(/^v/i, '')
    return {
      current,
      latest,
      available: compareVersions(latest, current) > 0,
      installKind: kind,
      url: release.html_url,
      error: null,
    }
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err)
    return { current, latest: null, available: false, installKind: kind, url: null, error }
  }
}

/** Downloads the release file into a fresh temp folder and returns its path. */
async function download(
  release: Release,
  kind: InstallKind,
  auth: string | null,
  log: (line: string) => void,
): Promise<string> {
  const asset = pickAsset(release, kind)
  if (!asset) throw new Error(`Release ${release.tag_name} has no ${kind} file to install.`)
  log(`Downloading ${asset.name}…`)
  // GitHub answers with a redirect to a signed link; fetch drops the token when it leaves GitHub.
  const res = await fetch(asset.url, { headers: headers(auth, 'application/octet-stream') })
  if (!res.ok) throw new Error(explainHttp(res.status, !!auth))
  const dir = await mkdtemp(join(tmpdir(), 'strata-update-'))
  const file = join(dir, asset.name)
  await writeFile(file, Buffer.from(await res.arrayBuffer()))
  return file
}

/** Runs a command with the terminal attached (for sudo's password prompt) or detached (GUI). */
function exec(cmd: string, args: string[], terminal: boolean): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: terminal ? 'inherit' : 'ignore' })
    child.on('error', reject)
    child.on('exit', (code) => resolve(code ?? 1))
  })
}

/**
 * Installs the newest release over this one. A .deb goes through apt (pkexec asks for the
 * password in a system dialog; on the command line sudo asks in the terminal). An AppImage is
 * swapped in place. A source checkout is updated with git, which we leave to the user.
 */
export async function install(
  opts: { terminal?: boolean; log?: (line: string) => void } = {},
): Promise<InstallResult> {
  const log = opts.log ?? (() => {})
  const kind = installKind()
  if (kind === 'source')
    return {
      ok: false,
      restart: false,
      message:
        'This copy runs from the source code. Update it with: git pull && pnpm install, then start it again.',
    }
  const { release, auth } = await latestRelease()
  const latest = release.tag_name.replace(/^v/i, '')
  if (compareVersions(latest, app.getVersion()) <= 0)
    return { ok: true, restart: false, message: `Strata ${app.getVersion()} is up to date.` }

  const file = await download(release, kind, auth, log)
  if (kind === 'appimage') {
    const target = process.env['APPIMAGE']!
    const next = join(dirname(target), `.strata-update-${process.pid}`)
    // A plain rename fails across file systems (/tmp is often its own), so copy instead.
    await rename(file, next).catch(async () => writeFile(next, await readFile(file)))
    await chmod(next, 0o755)
    await rename(next, target)
    return { ok: true, restart: true, message: `Strata ${latest} is installed.` }
  }

  log('Installing (your password may be needed)…')
  const root = process.getuid?.() === 0
  const [cmd, args] = root
    ? ['apt-get', ['install', '-y', file]]
    : opts.terminal
      ? ['sudo', ['apt-get', 'install', '-y', file]]
      : ['pkexec', ['apt-get', 'install', '-y', file]]
  let code: number
  try {
    code = await exec(cmd as string, args as string[], !!opts.terminal)
  } catch {
    return {
      ok: false,
      restart: false,
      message: `Could not run ${cmd}. Install it by hand: sudo apt install ${file}`,
    }
  }
  if (code !== 0)
    return {
      ok: false,
      restart: false,
      message: `The install did not finish (it may have been cancelled). To do it by hand: sudo apt install ${file}`,
    }
  return { ok: true, restart: true, message: `Strata ${latest} is installed.` }
}

export function restart(): void {
  app.relaunch()
  app.exit(0)
}
