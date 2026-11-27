import type { VaultManifest } from '@strata/core'

export const CATEGORICAL = ['#3451C6', '#D9480F', '#0B7A75', '#B7791F', '#7048B6'] as const
export const INK = '#1A1C1F'
export const MUTED = '#5C6066'
export const SURFACE = '#FFFFFF'
export const BORDER = '#E4E4DF'
export const ACCENT = '#3451C6'
export const ACCENT_SOFT = '#E8ECFB'
export const AI = '#7048B6'
export const AI_SOFT = '#F6F2FC'
export const WARN = '#D9480F'
export const WARN_SOFT = '#FDF1E7'
export const CONCEPT = '#FFF4C2'
export const CONCEPT_BORDER = '#D9B63C'
export const GOOD = '#1B6333'

/** Colour for items that have no colour-by value. */
export const NEUTRAL = '#8A8F98'

/**
 * Maps the colour keys of the active colour-by (option ids of a dimension, or RQ ids) to palette
 * colours, in definition order; an option's own colour wins.
 */
export function colourKeys(
  manifest: VaultManifest | null,
  projectId: string | null,
  colourBy: string | undefined,
): Map<string, string> {
  const out = new Map<string, string>()
  if (!manifest || !projectId) return out
  const items: { id: string; colour?: string }[] =
    colourBy === 'rq'
      ? manifest.researchQuestions
          .filter((q) => q.projectId === projectId)
          .sort((a, b) => a.order - b.order)
      : (manifest.dimensions.find(
          (d) => d.projectId === projectId && (colourBy ? d.id === colourBy : d.colourByDefault),
        )?.options ?? [])
  items.forEach((o, i) => out.set(o.id, o.colour ?? CATEGORICAL[i % CATEGORICAL.length]!))
  return out
}

/** `#rrggbb` + alpha -> `rgba(...)`; sigma edges and canvas both accept it. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}
