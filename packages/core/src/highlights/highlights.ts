import type { History } from '../history'
import type { Highlight } from '../model/types'
import { assertSafeId } from '../model/safeId'
import type { VaultFs } from '../vault/fs'

/** The file operations highlights need; a subset of VaultFs, so the watcher is not required. */
export type HighlightFiles = Pick<VaultFs, 'readText' | 'writeText' | 'remove'>

export type NewHighlight = Omit<Highlight, 'id'>

const pathOf = (paperId: string) => `highlights/${assertSafeId(paperId)}.json`
const randomId = () => `h${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

/**
 * Highlights of each paper in `highlights/<citekey>.json` (spec §4.1). Rect coordinates are
 * fractions (0..1) of the page size, so they are independent of the zoom level.
 * Adding and removing are undoable history entries; `onChange` runs after every write, undo and redo included.
 */
export function createHighlights(
  files: HighlightFiles,
  history: History,
  newId: () => string = randomId,
  onChange: (paperId: string) => void = () => undefined,
) {
  /** Throws on a file that does not parse, so a write never replaces content it could not read. */
  async function load(paperId: string): Promise<Highlight[]> {
    const text = await files.readText(pathOf(paperId))
    if (text === null) return []
    const parsed: unknown = JSON.parse(text)
    if (!Array.isArray(parsed)) throw new Error(`${pathOf(paperId)} is not a highlight list`)
    return parsed as Highlight[]
  }

  async function save(paperId: string, all: Highlight[]): Promise<void> {
    if (all.length) await files.writeText(pathOf(paperId), JSON.stringify(all, null, 2))
    else await files.remove(pathOf(paperId))
    onChange(paperId)
  }

  const list = (paperId: string): Promise<Highlight[]> => load(paperId).catch(() => [])
  const insert = async (h: Highlight) => save(h.paperId, [...(await load(h.paperId)), h])
  const drop = async (paperId: string, id: string) =>
    save(
      paperId,
      (await load(paperId)).filter((h) => h.id !== id),
    )

  return {
    /** The paper's highlights; empty when there are none or the file is unreadable. */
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
