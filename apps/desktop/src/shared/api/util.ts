import type { Commands } from '@strata/core'

/** Runtime list of a namespace's methods; the type forces it to match the interface exactly. */
export type Methods<T> = { [M in keyof T]: true }

/** Marks every name as a method: `flag(NAMES)` builds the Methods entry for a command list. */
export const flag = <T extends readonly string[]>(names: T) =>
  Object.fromEntries(names.map((n) => [n, true])) as { [K in T[number]]: true }

/** The subset of core's undoable commands a namespace forwards. */
export type CommandsOf<T extends readonly (keyof Commands)[]> = Pick<Commands, T[number]>

/** A namespace nobody has filled yet. The owning slice replaces this with its methods. */
export type EmptyApi = Record<never, never>
