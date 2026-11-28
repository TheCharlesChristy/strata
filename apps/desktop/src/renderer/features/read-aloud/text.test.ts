import { describe, expect, it } from 'vitest'
import { pdfParts, sentences, textParts } from './text'

describe('pdfParts', () => {
  it('joins lines, mends hyphenation, keeps pages and stops at the references', () => {
    const pages = [
      ['Lantern graphs help archi-', 'vists trace citations.', ''],
      ['They were  useful.', '7 References', '[1] Okafor, A. (2021).'],
    ]
    expect(pdfParts(pages, 3)).toEqual([
      { text: 'Lantern graphs help archivists trace citations.', page: 3 },
      { text: 'They were useful.', page: 4 },
    ])
  })
})

describe('sentences', () => {
  it('splits at sentence ends but not inside abbreviations or numbers', () => {
    const text = 'We interviewed 12 people, e.g. archivists. It took 2.5 hours! Why? (Time.)'
    const out = sentences(text)
    expect(out.map((s) => s.text)).toEqual([
      'We interviewed 12 people, e.g. archivists.',
      'It took 2.5 hours!',
      'Why?',
      '(Time.)',
    ])
    expect(out.every((s) => text.slice(s.start, s.start + s.text.length) === s.text)).toBe(true)
  })

  it('breaks very long sentences into pieces the model can take, the first one short', () => {
    const long = Array.from({ length: 80 }, (_, i) => `word${i}`).join(' ') + ', and the rest.'
    const parts = textParts(long).map((p) => p.text)
    expect(parts.length).toBeGreaterThan(1)
    expect(parts[0]!.length).toBeLessThanOrEqual(80)
    expect(parts.every((p) => p.length <= 180)).toBe(true)
    expect(parts.join(' ')).toBe(long)
  })
})
