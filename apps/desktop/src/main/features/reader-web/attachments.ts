import { copyFile, mkdir, open, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'

/** Copies a downloaded PDF to `<vault>/attachments/<paperId>.pdf` (atomic); returns the vault-relative path. */
export async function storePdf(
  vaultPath: string,
  paperId: string,
  source: string,
): Promise<string> {
  if (!/^[\w.-]+$/.test(paperId) || paperId.startsWith('.')) throw new Error('Invalid paper id')
  const head = Buffer.alloc(5)
  const file = await open(source, 'r')
  try {
    await file.read(head, 0, 5, 0)
  } finally {
    await file.close()
  }
  if (head.toString('latin1') !== '%PDF-') throw new Error('The downloaded file is not a PDF')

  const dir = join(vaultPath, 'attachments')
  await mkdir(dir, { recursive: true })
  const dest = join(dir, `${paperId}.pdf`)
  const temp = `${dest}.part`
  try {
    await copyFile(source, temp)
    await rename(temp, dest)
  } catch (e) {
    await rm(temp, { force: true })
    throw e
  }
  return `attachments/${paperId}.pdf`
}
