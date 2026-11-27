import type { Claim, Concept, Dimension, Edge, Paper } from '../model/types'

export const nid = {
  project: (id: string) => `project:${id}`,
  rq: (id: string) => `rq:${id}`,
  paper: (id: string) => `paper:${id}`,
  dimension: (id: string) => `dimension:${id}`,
  value: (dimensionId: string, optionId: string) => `value:${dimensionId}:${optionId}`,
  claim: (id: string) => `claim:${id}`,
  concept: (id: string) => `concept:${id}`,
}

/** Targets of [[wikilinks]] are stored as `ref:<id>` and resolved once all node ids are known. */
export const REF = 'ref:'

const edge = (
  source: string,
  target: string,
  kind: Edge['kind'],
  more: Partial<Edge> = {},
): Edge => ({
  source,
  target,
  kind,
  status: 'confirmed',
  ...more,
})

export function paperEdges(paper: Paper, dimensions: Dimension[]): Edge[] {
  const src = nid.paper(paper.id)
  const choice = new Set(
    dimensions.filter((d) => d.type === 'single' || d.type === 'multi').map((d) => d.id),
  )
  const out = (paper.cites ?? []).map((c) => edge(src, nid.paper(c), 'cites'))
  for (const data of Object.values(paper.projects)) {
    if (data.archived) continue
    for (const l of data.rqs)
      out.push(edge(src, nid.rq(l.rq), 'informs', { relevance: l.relevance }))
    for (const [dim, values] of Object.entries(data.values)) {
      if (!choice.has(dim)) continue
      for (const v of values)
        out.push(edge(src, nid.value(dim, String(v.value)), 'value', { evidence: evidenceOf(v) }))
    }
  }
  return out
}

export function claimEdges(claim: Claim): Edge[] {
  const src = nid.claim(claim.id)
  return [
    ...claim.rqIds.map((rq) => edge(src, nid.rq(rq), 'answers')),
    ...claim.evidence.map((e) =>
      edge(nid.paper(e.paper), src, e.type, { evidence: evidenceOf(e) }),
    ),
  ]
}

export function conceptEdges(concept: Concept): Edge[] {
  const refs = new Set(
    [...concept.body.matchAll(/\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g)].map((m) => m[1]!.trim()),
  )
  return [...refs].map((r) => edge(nid.concept(concept.id), REF + r, 'link'))
}

function evidenceOf({
  quote,
  page,
  highlightId,
}: {
  quote?: string
  page?: number
  highlightId?: string
}) {
  return quote === undefined && page === undefined && highlightId === undefined
    ? undefined
    : { quote, page, highlightId }
}
