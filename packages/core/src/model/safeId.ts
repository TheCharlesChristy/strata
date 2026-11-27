/** Throws unless `id` is safe to use as a file name: word characters, dots and dashes, no leading dot. */
export function assertSafeId(id: string): string {
  if (!/^[\w.-]+$/.test(id) || id.startsWith('.')) throw new Error(`Invalid id "${id}"`)
  return id
}
