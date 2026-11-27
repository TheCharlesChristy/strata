/** A change to one leaf of a JSON-like object, with the old and new value (undefined = absent). */
export interface Change {
  path: string[]
  old: unknown
  new: unknown
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Leaf-level differences between two objects; arrays and scalars are compared as whole values. */
export function diff(before: unknown, after: unknown, path: string[] = []): Change[] {
  if (isObject(before) && isObject(after))
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((k) =>
      diff(before[k], after[k], [...path, k]),
    )
  return JSON.stringify(before) === JSON.stringify(after) ? [] : [{ path, old: before, new: after }]
}

/** Writes one side of the changes into `target` in place, leaving every untouched field as it is. */
export function applyChanges(target: object, changes: Change[], side: 'old' | 'new'): void {
  for (const c of changes) {
    const value = c[side]
    let node = target as Record<string, unknown>
    let reachable = true
    for (const key of c.path.slice(0, -1)) {
      if (!isObject(node[key])) {
        if (value === undefined) {
          reachable = false // nothing to delete below a missing parent
          break
        }
        node[key] = {}
      }
      node = node[key] as Record<string, unknown>
    }
    if (!reachable) continue
    const last = c.path[c.path.length - 1]!
    if (value === undefined) delete node[last]
    else node[last] = JSON.parse(JSON.stringify(value))
  }
}
