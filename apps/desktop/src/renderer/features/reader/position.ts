/** Where the reader left off in a paper; kept in localStorage, one entry per paper. */
export interface Position {
  page: number
  /** How far down the page the top of the view is (0..1). */
  fraction: number
  scale: number | null
}

const key = (paperId: string) => `strata.reader.position.${paperId}`

export function loadPosition(paperId: string): Position {
  try {
    const saved = JSON.parse(localStorage.getItem(key(paperId)) ?? 'null') as Position | null
    if (saved && saved.page >= 1) return saved
  } catch {
    // fall through to the default
  }
  return { page: 1, fraction: 0, scale: null }
}

export const savePosition = (paperId: string, p: Position): void =>
  localStorage.setItem(key(paperId), JSON.stringify(p))
