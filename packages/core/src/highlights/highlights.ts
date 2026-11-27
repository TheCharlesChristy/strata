import type { History } from '../history'
import type { Highlight } from '../model/types'
import type { VaultFs } from '../vault/fs'

/** The file operations highlights need; a subset of VaultFs, so the watcher is not required. */
export type HighlightFiles = Pick<VaultFs, 'readText' | 'writeText' | 'remove'>

export type NewHighlight = Omit<Highlight, 'id'>

const pathOf = (paperId: string) => `highlights/${paperId}.json`
const randomId = () => `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/**
 * Highlights of each paper in `highlights/<citekey>.json` (spec §4.1). Rect coordinates are
 * fractions (0..1) of the page size, so they are independent of the zoom level.
 * Adding and removing are undoable history entries.
 */
export function createHighlights(
  files: HighlightFiles,
  history: History,
  newId: () => string = randomId,
) {
  async function list(paperId: string): Promise<Highlight[]> {
    const text = await files.readText(pathOf(paperId))
    if (text === null) return []
    try {
      const parsed: unknown = JSON.parse(text)
      return Array.isArray(parsed) ? (parsed as Highlight[]) : []
    } catch {
      return []
    }
  }

  async function save(paperId: string, all: Highlight[]): Promise<void> {
    if (all.length) await files.writeText(pathOf(paperId), JSON.stringify(all, null, 2))
    else await files.remove(pathOf(paperId))
  }

  const insert = async (h: Highlight) => save(h.paperId, [...(await list(h.paperId)), h])
  const drop = async (paperId: string, id: string) =>
    save(
      paperId,
      (await list(paperId)).filter((h) => h.id !== id),
    )

  return {
    list,
    /** Returns the new highlight's id. */
    async add(input: NewHighlight): Promise<string> {
      const h: Highlight = { ...input, id: newId() }
      await history.execute({
        label: 'Add highlight',
        do: () => insert(h),
        undo: () => drop(h.paperId, h.id),
      })
      return h.id
    },
    async remove(paperId: string, id: string): Promise<void> {
      const h = (await list(paperId)).find((x) => x.id === id)
      if (!h) return
      await history.execute({
        label: 'Remove highlight',
        do: () => drop(paperId, id),
        undo: () => insert(h),
      })
    },
  }
}

export type Highlights = ReturnType<typeof createHighlights>
