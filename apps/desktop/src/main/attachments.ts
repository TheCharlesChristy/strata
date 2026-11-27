import { join } from 'node:path'

/** Vault-relative path of a paper's PDF; the one place the layout `attachments/<id>.pdf` is defined. */
export function attachmentRel(paperId: string): string {
  if (!/^[\w.-]+$/.test(paperId) || paperId.startsWith('.')) throw new Error('Invalid paper id')
  return `attachments/${paperId}.pdf`
}

export const attachmentFile = (vaultPath: string, paperId: string): string =>
  join(vaultPath, attachmentRel(paperId))
