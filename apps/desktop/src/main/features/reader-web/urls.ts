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

/**
 * The PDF link of a publisher page that does not carry the `citation_pdf_url` tag (or adds it only
 * after its scripts run). It is the same link as the page's own "PDF" button.
 */
export function knownPdfLink(pageUrl: string): string | null {
  let u: URL
  try {
    u = new URL(pageUrl)
  } catch {
    return null
  }
  // IEEE Xplore: /document/123 -> its PDF viewer page, which shows the PDF in a frame.
  const ieee = /^\/(?:abstract\/)?document\/(\d+)/.exec(u.pathname)
  if (u.hostname === 'ieeexplore.ieee.org' && ieee)
    return `https://ieeexplore.ieee.org/stamp/stamp.jsp?tp=&arnumber=${ieee[1]}`
  return null
}
