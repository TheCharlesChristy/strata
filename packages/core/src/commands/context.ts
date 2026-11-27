import { slugify, uniqueId } from '../model/slug'
import type { History } from '../history'
import { applyChanges, diff } from './patch'
import type { EntityKind, EntityMap, Vault } from '../vault/vault'

export interface CommandContext {
  vault: Vault
  history: History
  now(): string
  /** Applies `change` to a copy of an entity and executes the resulting field-level edit as one undoable history entry. */
  edit<K extends 'paper' | 'claim'>(
    kind: K,
    id: string,
    label: string,
    change: (entity: EntityMap[K]) => void,
  ): Promise<void>
  /** A free file name for a new claim or concept, derived from its text. */
  freeId(kind: 'claim' | 'concept', text: string): Promise<string>
  /** Creates an entity as one undoable history entry (undo deletes the new file). */
  create<K extends EntityKind>(kind: K, entity: EntityMap[K], label: string): Promise<void>
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

export function createContext(vault: Vault, history: History, now: () => string): CommandContext {
  return {
    vault,
    history,
    now,
    async edit(kind, id, label, change) {
      const before = await vault.read(kind, id)
      if (!before) throw new Error(`No ${kind} "${id}"`)
      const after = clone(before)
      change(after)
      // Only the touched fields are written, onto a fresh read, so later saves to the file survive undo and redo.
      const changes = diff(before, after)
      const apply = (side: 'old' | 'new') => async () => {
        if (!(await vault.update(kind, id, (e) => applyChanges(e, changes, side))))
          throw new Error(`No ${kind} "${id}"`)
      }
      await history.execute({ label, do: apply('new'), undo: apply('old') })
    },
    async freeId(kind, text) {
      return uniqueId(slugify(text, 40) || kind, new Set(await vault.ids(kind)))
    },
    async create(kind, entity, label) {
      await history.execute({
        label,
        do: () => vault.write(kind, entity),
        undo: () => vault.remove(kind, entity.id),
      })
    },
  }
}
