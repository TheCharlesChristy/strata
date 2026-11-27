import type { Author } from '../../model/types'

/** "Family, Given" or "Given Family". */
function parseAuthor(name: string): Author {
  const n = name.trim()
  const comma = n.indexOf(',')
  if (comma > 0)
    return { family: n.slice(0, comma).trim(), given: n.slice(comma + 1).trim() || undefined }
  const space = n.lastIndexOf(' ')
  return space > 0 ? { family: n.slice(space + 1), given: n.slice(0, space) } : { family: n }
}

/**
 * Splits a free-text author list on `;`, newlines and " and ". A plain comma separates authors
 * only when every part is a full name ("Ada Okafor, Bo Lind"), otherwise it means "Family, Given".
 */
export function parseAuthors(text: string): Author[] {
  let parts = text
    .split(/;|\n|\s+and\s+/i)
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length === 1 && parts[0]!.includes(',')) {
    const byComma = parts[0]!.split(',').map((s) => s.trim())
    if (byComma.every((s) => s.includes(' '))) parts = byComma
  }
  return parts.map(parseAuthor)
}
