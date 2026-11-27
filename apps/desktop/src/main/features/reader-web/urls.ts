/** Parses `raw` and returns it only if it is an http(s) URL. */
export function httpUrl(raw: string): string | null {
  try {
    const u = new URL(raw)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

/** Whether a URL's path names a PDF (other PDF pages are caught as downloads). */
export const looksLikePdf = (url: string): boolean => {
  try {
    return new URL(url).pathname.toLowerCase().endsWith('.pdf')
  } catch {
    return false
  }
}
