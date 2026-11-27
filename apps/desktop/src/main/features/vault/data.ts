import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { BrowserWindow, dialog, type SaveDialogOptions } from 'electron'
import { exportProjectData, type ProjectExportFormat } from '@strata/core'
import type { RepairReport } from '../../../shared/api'
import { session } from './session'
import { walk, zipFiles } from './zip'

/** Sync tools name the copy they set aside after an edit clash like these. */
const CONFLICT = /sync-conflict|conflicted copy/i

async function pickTarget(opts: SaveDialogOptions): Promise<string | null> {
  const win = BrowserWindow.getFocusedWindow() ?? undefined
  const r = await (win ? dialog.showSaveDialog(win, opts) : dialog.showSaveDialog(opts))
  return r.canceled || !r.filePath ? null : r.filePath
}

const stamp = () => new Date().toISOString().slice(0, 10)

/** Zips the vault (without the rebuildable `.strata` cache) to a file the user picks. */
export async function backup(): Promise<string | null> {
  const { info } = session()
  const target = await pickTarget({
    defaultPath: join(info.path, '..', `${info.name}-${stamp()}.zip`),
    filters: [{ name: 'Zip', extensions: ['zip'] }],
  })
  if (!target) return null
  await zipFiles(info.path, await walk(info.path, ['.strata']), target)
  return target
}

export async function exportProjectFile(
  projectId: string,
  format: ProjectExportFormat,
): Promise<string | null> {
  const { vault } = session()
  const target = await pickTarget({
    defaultPath: `${projectId}-${stamp()}.${format}`,
    filters: [{ name: format.toUpperCase(), extensions: [format] }],
  })
  if (!target) return null
  const [papers, claims] = await Promise.all([vault.readAll('paper'), vault.readAll('claim')])
  await writeFile(target, exportProjectData(vault.manifest, projectId, papers, claims, format))
  return target
}

/** Rebuilds the index from the files and reports sync-conflict copies for the user to settle. */
export async function repair(): Promise<RepairReport> {
  const { info, index, vault } = session()
  await index.rebuild(vault)
  const conflicts = (await walk(info.path, ['.strata'])).filter((f) => CONFLICT.test(f))
  return { papers: (await vault.readAll('paper')).length, conflicts }
}
