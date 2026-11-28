import { describe, expect, it } from 'vitest'
import { pdfProse, sentences } from './text'

describe('pdfProse', () => {
  it('joins lines, mends hyphenation and stops at the references', () => {
    const pages = [
      ['Lantern graphs help archi-', 'vists trace citations.', ''],
      ['They were  useful.', '7 References', '[1] Okafor, A. (2021).'],
    ]
    expect(pdfProse(pages)).toBe(
      'Lantern graphs help archivists trace citations. They were useful.',
    )
  })
})

describe('sentences', () => {
  it('splits at sentence ends but not inside abbreviations or numbers', () => {
    expect(
      sentences('We interviewed 12 people, e.g. archivists. It took 2.5 hours! Why? (Time.)'),
    ).toEqual([
      'We interviewed 12 people, e.g. archivists.',
      'It took 2.5 hours!',
      'Why?',
      '(Time.)',
    ])
  })

  it('breaks very long sentences into pieces the model can take', () => {
    const long = Array.from({ length: 80 }, (_, i) => `word${i}`).join(' ') + ', and the rest.'
    const parts = sentences(long)
    expect(parts.length).toBeGreaterThan(1)
    expect(parts[0]!.length).toBeLessThanOrEqual(120)
    expect(parts.every((p) => p.length <= 300)).toBe(true)
    expect(parts.join(' ')).toBe(long)
  })
})
