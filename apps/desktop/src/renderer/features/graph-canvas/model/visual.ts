import type { ClaimStatus, GraphNode } from '@strata/core'
import {
  AI,
  AI_SOFT,
  BORDER,
  CONCEPT,
  CONCEPT_BORDER,
  GOOD,
  INK,
  MUTED,
  NEUTRAL,
  SURFACE,
  WARN,
  WARN_SOFT,
  ACCENT,
  EDGE_TONES,
  onPalette,
  withAlpha,
} from './palette'

export type Shape = 'pill' | 'circle' | 'diamond'

/** How one node is drawn, before zoom and fading are applied. */
export interface Visual {
  shape: Shape
  fill: string
  stroke: string
  strokeWidth: number
  dash: boolean
  textColour: string
  /** Circles and diamonds are small markers; their label sits beside them. */
  labelOutside: boolean
  /** Marker radius (circle/diamond) or half the height (containers). */
  radius: number
}

/** Claim status is the colour of the claim's dot; the side panel and legend spell it out. */
export const CLAIM: Record<ClaimStatus, { text: string; colour: string }> = {
  consensus: { text: 'Consensus', colour: GOOD },
  contested: { text: 'Contested', colour: WARN },
  'single-source': { text: 'Single source', colour: MUTED },
}

export function visualOf(n: GraphNode, colours: ReadonlyMap<string, string>): Visual {
  const base = { dash: false, strokeWidth: 1.5, labelOutside: false, radius: 14 }
  const colour = (n.colourKey && colours.get(n.colourKey)) || NEUTRAL
  switch (n.kind) {
    case 'project':
      return { ...base, shape: 'pill', fill: INK, stroke: INK, textColour: SURFACE, radius: 17 }
    case 'rq':
      return n.thin
        ? {
            ...base,
            shape: 'pill',
            fill: WARN_SOFT,
            stroke: WARN,
            dash: true,
            textColour: WARN,
            radius: 16,
          }
        : {
            ...base,
            shape: 'pill',
            fill: SURFACE,
            stroke: ACCENT,
            strokeWidth: 2,
            textColour: INK,
            radius: 16,
          }
    case 'paper': {
      const radius = Math.min(13, 6 + Math.sqrt(n.degree) * 1.6)
      const paper = {
        ...base,
        shape: 'circle' as const,
        labelOutside: true,
        radius,
        textColour: INK,
      }
      if (n.ghost)
        return { ...paper, fill: AI_SOFT, stroke: AI, dash: true, radius: Math.min(radius, 8) }
      if (n.status === 'read') return { ...paper, fill: colour, stroke: colour }
      if (n.status === 'reading') return { ...paper, fill: withAlpha(colour, 0.55), stroke: colour }
      return { ...paper, fill: SURFACE, stroke: colour, strokeWidth: 2, textColour: INK }
    }
    case 'value':
      return {
        ...base,
        shape: 'diamond',
        fill: withAlpha(colour, 0.18),
        stroke: colour,
        labelOutside: true,
        radius: 9,
        textColour: INK,
      }
    case 'dimension':
      return {
        ...base,
        shape: 'pill',
        fill: SURFACE,
        stroke: BORDER,
        strokeWidth: 1,
        textColour: MUTED,
        radius: 12,
      }
    case 'claim': {
      // Just text, like everything else: a dot in the status colour with the claim beside it.
      const colour = CLAIM[n.claimStatus ?? 'single-source'].colour
      return {
        ...base,
        shape: 'circle',
        fill: colour,
        stroke: colour,
        labelOutside: true,
        radius: 6,
        textColour: INK,
      }
    }
    case 'concept':
      return {
        ...base,
        shape: 'circle',
        fill: CONCEPT,
        stroke: CONCEPT_BORDER,
        labelOutside: true,
        radius: 6,
        textColour: INK,
      }
  }
}

export const KIND_LABEL: Record<GraphNode['kind'], string> = {
  project: 'Project',
  rq: 'Research question',
  paper: 'Paper',
  dimension: 'Dimension',
  value: 'Value',
  claim: 'Claim',
  concept: 'Concept',
}

const edgeColours = (): Record<string, string> => ({
  supports: GOOD,
  opposes: WARN,
  qualifies: EDGE_TONES.qualifies,
  informs: NEUTRAL,
  answers: NEUTRAL,
  value: EDGE_TONES.value,
  cites: EDGE_TONES.cites,
  link: CONCEPT_BORDER,
  contains: EDGE_TONES.contains,
  option: EDGE_TONES.contains,
})
export const EDGE_COLOUR: Record<string, string> = edgeColours()

// Keep the tables above in step with the theme.
onPalette(() => {
  Object.assign(EDGE_COLOUR, edgeColours())
  CLAIM.consensus.colour = GOOD
  CLAIM.contested.colour = WARN
  CLAIM['single-source'].colour = MUTED
})

export const EDGE_SIZE: Record<string, number> = {
  supports: 2,
  opposes: 2,
  qualifies: 2,
  informs: 1.2,
  answers: 1.2,
}
