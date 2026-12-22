import { describe, expect, it } from 'vitest'
import { httpUrl, knownPdfLink, looksLikePdf } from './urls'

describe('httpUrl', () => {
  it('accepts http and https only', () => {
    expect(httpUrl('https://example.org/a')).toBe('https://example.org/a')
    expect(httpUrl('http://example.org')).toBe('http://example.org/')
    for (const bad of ['file:///etc/passwd', 'javascript:alert(1)', 'ftp://x.org', 'nope', ''])
      expect(httpUrl(bad)).toBeNull()
  })
})

describe('looksLikePdf', () => {
  it('checks the path, not the query', () => {
    expect(looksLikePdf('https://example.org/papers/x.PDF?download=1')).toBe(true)
    expect(looksLikePdf('https://example.org/view?file=x.pdf')).toBe(false)
    expect(looksLikePdf('not a url')).toBe(false)
  })
})

describe('knownPdfLink', () => {
  it('maps an IEEE Xplore page to its PDF viewer, and nothing else', () => {
    expect(knownPdfLink('https://ieeexplore.ieee.org/document/9488764/')).toBe(
      'https://ieeexplore.ieee.org/stamp/stamp.jsp?tp=&arnumber=9488764',
    )
    expect(knownPdfLink('https://ieeexplore.ieee.org/abstract/document/1')).toBe(
      'https://ieeexplore.ieee.org/stamp/stamp.jsp?tp=&arnumber=1',
    )
    expect(knownPdfLink('https://ieeexplore.ieee.org/search/searchresult.jsp')).toBeNull()
    expect(knownPdfLink('https://evil.example.org/document/1')).toBeNull()
    expect(knownPdfLink('nope')).toBeNull()
  })
})
