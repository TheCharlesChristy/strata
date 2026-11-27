import type { Highlight } from '@strata/core'

/** Highlight colour and label by meaning (palette from the design). */
export const MEANING: Record<Highlight['meaning'], { colour: string; label: string }> = {
  note: { colour: '#D9B63C', label: 'Note' },
  supports: { colour: '#0B7A75', label: 'Supports a claim' },
  opposes: { colour: '#D9480F', label: 'Opposes a claim' },
  method: { colour: '#7048B6', label: 'Dimension value' },
  custom: { colour: '#3451C6', label: 'Highlight' },
}
