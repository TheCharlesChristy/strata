export const ascii = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Lower-case ASCII slug of at most `max` characters; empty when nothing usable remains. */
export function slugify(text: string, max = 48): string {
  return ascii(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, max)
    .replace(/-+$/, '')
}

/** a, b, ... z, aa, ab ... for collision suffixes (0 -> "a"). */
function letters(n: number): string {
  let s = ''
  for (let i = n + 1; i > 0; i = Math.floor((i - 1) / 26))
    s = String.fromCharCode(97 + ((i - 1) % 26)) + s
  return s
}

/** `base` if free, otherwise `base` + a, b, c ... (first free). */
export function uniqueId(base: string, taken: ReadonlySet<string>): string {
  if (!taken.has(base)) return base
  for (let n = 0; ; n++) if (!taken.has(base + letters(n))) return base + letters(n)
}
