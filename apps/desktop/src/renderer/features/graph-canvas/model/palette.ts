import type { VaultManifest } from '@strata/core'

// The canvas cannot read CSS variables cheaply per frame, so it keeps its own copy of the theme
// (mirroring packages/ui/src/tokens.css). The exports are live bindings: `setDark` swaps them, and
// everything reads them when it paints.
const LIGHT = {
  categorical: ['#3451C6', '#D9480F', '#0B7A75', '#B7791F', '#7048B6'],
  ink: '#1A1C1F',
  muted: '#5C6066',
  surface: '#FFFFFF',
  border: '#E4E4DF',
  accent: '#3451C6',
  accentSoft: '#E8ECFB',
  ai: '#7048B6',
  aiSoft: '#F6F2FC',
  warn: '#D9480F',
  warnSoft: '#FDF1E7',
  concept: '#FFF4C2',
  conceptBorder: '#D9B63C',
  good: '#1B6333',
  neutral: '#8A8F98',
  qualifies: '#B7791F',
  value: '#B4B8C0',
  cites: '#C9CCD2',
  contains: '#E1E1DC',
}
type Palette = typeof LIGHT
const DARK: Palette = {
  categorical: ['#7B93F0', '#F0895C', '#3FBFB7', '#E0B04F', '#AB8CE3'],
  ink: '#E6E7E9',
  muted: '#9BA1A9',
  surface: '#1E2125',
  border: '#2F333A',
  accent: '#7B93F0',
  accentSoft: '#252E52',
  ai: '#B9A1F2',
  aiSoft: '#29223F',
  warn: '#F0895C',
  warnSoft: '#3A2318',
  concept: '#3A3218',
  conceptBorder: '#B8952A',
  good: '#5CC384',
  neutral: '#7D838C',
  qualifies: '#E0B04F',
  value: '#5F656E',
  cites: '#474C54',
  contains: '#33373D',
}

export let CATEGORICAL: readonly string[] = LIGHT.categorical
export let INK = LIGHT.ink
export let MUTED = LIGHT.muted
export let SURFACE = LIGHT.surface
export let BORDER = LIGHT.border
export let ACCENT = LIGHT.accent
export let ACCENT_SOFT = LIGHT.accentSoft
export let AI = LIGHT.ai
export let AI_SOFT = LIGHT.aiSoft
export let WARN = LIGHT.warn
export let WARN_SOFT = LIGHT.warnSoft
export let CONCEPT = LIGHT.concept
export let CONCEPT_BORDER = LIGHT.conceptBorder
export let GOOD = LIGHT.good
/** Colour for items that have no colour-by value. */
export let NEUTRAL = LIGHT.neutral
/** Edge colours that exist only on the canvas. */
export let EDGE_TONES = {
  qualifies: LIGHT.qualifies,
  value: LIGHT.value,
  cites: LIGHT.cites,
  contains: LIGHT.contains,
}

const listeners = new Set<() => void>()
/** Runs `fn` after every palette swap (for tables built from the palette). */
export const onPalette = (fn: () => void): void => void listeners.add(fn)

export function setDark(dark: boolean): void {
  const p = dark ? DARK : LIGHT
  CATEGORICAL = p.categorical
  INK = p.ink
  MUTED = p.muted
  SURFACE = p.surface
  BORDER = p.border
  ACCENT = p.accent
  ACCENT_SOFT = p.accentSoft
  AI = p.ai
  AI_SOFT = p.aiSoft
  WARN = p.warn
  WARN_SOFT = p.warnSoft
  CONCEPT = p.concept
  CONCEPT_BORDER = p.conceptBorder
  GOOD = p.good
  NEUTRAL = p.neutral
  EDGE_TONES = { qualifies: p.qualifies, value: p.value, cites: p.cites, contains: p.contains }
  listeners.forEach((fn) => fn())
}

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
