import type { Paper } from '../../model/types'
import { findDuplicate, mergeMeta } from './dedupe'
import type { ImportItem, ImportProposal, ImportRef } from './types'

/**
 * Proposes what to do with each reference: add it, or merge it into a library paper it
 * duplicates. References duplicating an earlier one of the same batch are folded into that one.
 */
export function planImport(refs: readonly ImportRef[], library: readonly Paper[]): ImportProposal {
  const items: ImportItem[] = []
  let folded = 0
  for (const ref of refs) {
    const earlier = findDuplicate(
      ref.meta,
      items.map((i) => i.ref.meta),
    )
    if (earlier) {
      const target = items[items.findIndex((i) => i.ref.meta === earlier.paper)]!.ref
      target.meta = mergeMeta(target.meta, ref.meta)
      target.tags = [...new Set([...target.tags, ...ref.tags])]
      folded++
      continue
    }
    const dup = findDuplicate(ref.meta, library)
    items.push({
      ref,
      match: dup
        ? { paperId: dup.paper.id, title: dup.paper.title, reason: dup.reason }
        : undefined,
    })
  }
  return { items, folded }
}
