import type { Handlers } from '../../ipc'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import {
  createManifest,
  parseManifest,
  validateVaultName,
  VAULT_DIRS,
  VAULT_FILE,
} from '@strata/core'
import { BrowserWindow, dialog, type OpenDialogOptions } from 'electron'
import type { StrataApi, VaultInfo } from '../../../shared/api'
import { readJson, writeJson } from '../../jsonStore'
import { backup, exportProjectFile, repair } from './data'
import { openSession, session } from './session'

const RECENT_FILE = 'recent-vaults.json'
const MAX_RECENT = 8

/** Folders the user picked in the native dialog this run; the renderer cannot name any other location. */
const picked = new Set<string>()

async function assertTrusted(path: string, allowRecent: boolean): Promise<void> {
  if (picked.has(path)) return
  if (allowRecent && (await readJson<VaultInfo[]>(RECENT_FILE, [])).some((v) => v.path === path))
    return
  throw new Error('Choose the folder with the folder picker first')
}

async function activate(path: string, name: string): Promise<VaultInfo> {
  const info = { path, name }
  await openSession(path, name)
  const recent = await readJson<VaultInfo[]>(RECENT_FILE, [])
  await writeJson(
    RECENT_FILE,
    [info, ...recent.filter((v) => v.path !== path)].slice(0, MAX_RECENT),
  )
  return info
}

export const vault: StrataApi['vault'] = {
  async create({ parent, name }) {
    await assertTrusted(parent, false)
    const invalid = validateVaultName(name)
    if (invalid) throw new Error(invalid)
    const path = join(parent, name.trim())
    const existing = await readdir(path).catch(() => [])
    if (existing.length > 0) throw new Error('That folder already exists and is not empty')
    await Promise.all(VAULT_DIRS.map((d) => mkdir(join(path, d), { recursive: true })))
    const manifest = createManifest(name.trim(), new Date())
    await writeFile(join(path, VAULT_FILE), JSON.stringify(manifest, null, 2))
    return activate(path, manifest.name)
  },

  async open(path) {
    await assertTrusted(path, true)
    const text = await readFile(join(path, VAULT_FILE), 'utf8').catch(() => {
      throw new Error(`No ${VAULT_FILE} in ${basename(path)}; this is not a Strata project folder`)
    })
    return activate(path, parseManifest(text).name)
  },

  async choose() {
    const e2ePick = process.env['STRATA_E2E_PICK'] // e2e only: no native dialog
    let chosen: string | null = e2ePick ?? null
    if (!e2ePick) {
      const win = BrowserWindow.getFocusedWindow() ?? undefined
      const opts: OpenDialogOptions = { properties: ['openDirectory', 'createDirectory'] }
      const result = await (win ? dialog.showOpenDialog(win, opts) : dialog.showOpenDialog(opts))
      chosen = result.canceled ? null : (result.filePaths[0] ?? null)
    }
    if (chosen) picked.add(chosen)
    return chosen
  },

  recent: () => readJson<VaultInfo[]>(RECENT_FILE, []),
  manifest: async () => session().vault.manifest,
  saveManifest: (manifest) => {
    const { vault } = session()
    // A window still showing another vault must never overwrite this one's strata.json.
    if (manifest.createdAt !== vault.manifest.createdAt || manifest.name !== vault.manifest.name)
      throw new Error('This change was made for a different project. Reload and try again.')
    return vault.writeManifest(manifest)
  },
  backup,
  exportProject: exportProjectFile,
  repair,
}

export const handlers: Handlers = { vault }
