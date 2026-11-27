import type { ImportRef } from '@strata/core'

/** Resolves a DOI, arXiv id or link through the import-net API; a failure rejects so the dialog shows it. */
export async function resolveRef(input: string): Promise<ImportRef> {
  const r = await window.strata.importNet.resolve(input)
  if (!r.ok) throw new Error(`${input}: ${r.error.message}`)
  return { meta: r.value, tags: [] }
}
