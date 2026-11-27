import { randomUUID } from 'node:crypto'
import { access, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { assertSafeId } from '@strata/core'

/** Vault-relative path of a paper's PDF; the one place the layout `attachments/<id>.pdf` is defined. */
export const attachmentRel = (paperId: string): string => `attachments/${assertSafeId(paperId)}.pdf`

export const attachmentFile = (vaultPath: string, paperId: string): string =>
  join(vaultPath, attachmentRel(paperId))

/**
 * Atomically writes a paper's PDF (temp file, then rename). An existing attachment is kept unless
 * `replace` is set; returns whether the file was written.
 */
export async function writeAttachment(
  vaultPath: string,
  paperId: string,
  bytes: Uint8Array,
  replace = false,
): Promise<boolean> {
  const dest = attachmentFile(vaultPath, paperId)
  if (
    !replace &&
    (await access(dest).then(
      () => true,
      () => false,
    ))
  )
    return false
  await mkdir(dirname(dest), { recursive: true })
  const temp = `${dest}.${randomUUID()}.part`
  try {
    await writeFile(temp, bytes)
    await rename(temp, dest)
  } catch (err) {
    await rm(temp, { force: true })
    throw err
  }
  return true
}

export const removeAttachment = (vaultPath: string, paperId: string): Promise<void> =>
  rm(attachmentFile(vaultPath, paperId), { force: true })
