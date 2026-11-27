import type {
  Claim,
  ClaimStatus,
  Concept,
  Dimension,
  Edge,
  EvidenceLink,
  Paper,
  Project,
  ResearchQuestion,
} from '../model/types'
import { claimEdges, conceptEdges, nid, paperEdges, REF } from './edges'
import type { GhostPaper, GraphData, GraphNode } from './types'

export interface GraphInput {
  projects: Project[]
  researchQuestions: ResearchQuestion[]
  dimensions: Dimension[]
  papers: Paper[]
  claims: Claim[]
  concepts: Concept[]
  ghosts?: GhostPaper[]
}

export interface GraphOptions {
  /** A dimension id, or `rq`; defaults to the project's colour-by-default dimension. */
  colourBy?: string
}

/** An RQ with fewer papers than this is drawn as thin. */
export const THIN_RQ_PAPERS = 3

const RELEVANCE_RANK = { high: 0, medium: 1, low: 2 } as const

/** Consensus needs two supporting papers and no opposition; any opposition next to support is contested. */
export function claimStatus(evidence: EvidenceLink[]): ClaimStatus {
  const papers = (type: EvidenceLink['type']) =>
    new Set(evidence.filter((e) => e.type === type).map((e) => e.paper))
  const supports = papers('supports').size
  if (supports > 0 && papers('opposes').size > 0) return 'contested'
  return supports >= 2 ? 'consensus' : 'single-source'
}

/** Builds the graph of one project. Pure: the same input always gives the same graph. */
export function buildGraph(
  input: GraphInput,
  projectId: string,
  options: GraphOptions = {},
): GraphData {
  const project = input.projects.find((p) => p.id === projectId)
  if (!project) return { nodes: [], edges: [] }

  const rqs = input.researchQuestions
    .filter((q) => q.projectId === projectId)
    .sort((a, b) => a.order - b.order)
  const dims = input.dimensions
    .filter((d) => d.projectId === projectId)
    .sort((a, b) => a.order - b.order)
  const papers = input.papers.filter(
    (p) => p.projects[projectId] && !p.projects[projectId]!.archived,
  )
  const claims = input.claims.filter((c) => c.projectId === projectId && !c.archived)
  const concepts = input.concepts.filter((c) => c.projectId === projectId && !c.archived)
  const colourBy = options.colourBy ?? dims.find((d) => d.colourByDefault)?.id

  const nodes: GraphNode[] = []
  const add = (n: Omit<GraphNode, 'degree' | 'ghost'> & { ghost?: boolean }) =>
    nodes.push({ ...n, degree: 0, ghost: n.ghost ?? false })
  const edges: Edge[] = []
  const link = (source: string, target: string, kind: Edge['kind']) =>
    edges.push({ source, target, kind, status: 'confirmed' })

  add({ id: nid.project(project.id), kind: 'project', label: project.title })
  const paperCount = new Map<string, number>()
  for (const p of papers)
    for (const l of p.projects[projectId]!.rqs)
      paperCount.set(l.rq, (paperCount.get(l.rq) ?? 0) + 1)
  for (const q of rqs) {
    add({
      id: nid.rq(q.id),
      kind: 'rq',
      label: `${q.code}: ${q.text}`,
      thin: (paperCount.get(q.id) ?? 0) < THIN_RQ_PAPERS,
    })
    link(nid.project(project.id), nid.rq(q.id), 'contains')
  }
  for (const d of dims) {
    add({ id: nid.dimension(d.id), kind: 'dimension', label: d.name, dimensionId: d.id })
    link(nid.project(project.id), nid.dimension(d.id), 'contains')
    if (d.type !== 'single' && d.type !== 'multi') continue
    for (const o of d.options) {
      add({
        id: nid.value(d.id, o.id),
        kind: 'value',
        label: o.label,
        colourKey: o.id,
        dimensionId: d.id,
      })
      link(nid.dimension(d.id), nid.value(d.id, o.id), 'option')
    }
  }
  for (const p of papers) {
    const data = p.projects[projectId]!
    const topRq = [...data.rqs].sort(
      (a, b) => RELEVANCE_RANK[a.relevance] - RELEVANCE_RANK[b.relevance],
    )[0]
    add({
      id: nid.paper(p.id),
      kind: 'paper',
      label: p.title,
      status: data.status,
      year: p.year,
      colourKey:
        colourBy === 'rq'
          ? topRq?.rq
          : colourBy
            ? String(data.values[colourBy]?.[0]?.value ?? '') || undefined
            : undefined,
      inbox: !data.triage && data.rqs.length === 0,
    })
  }
  for (const c of claims)
    add({ id: nid.claim(c.id), kind: 'claim', label: c.text, claimStatus: claimStatus(c.evidence) })
  for (const c of concepts) add({ id: nid.concept(c.id), kind: 'concept', label: c.title })

  const ids = new Set(nodes.map((n) => n.id))
  const resolve = (target: string) =>
    target.startsWith(REF)
      ? [nid.paper, nid.claim, nid.concept]
          .map((f) => f(target.slice(REF.length)))
          .find((id) => ids.has(id))
      : target
  const entityEdges = [
    ...papers.flatMap((p) => paperEdges(p, dims)),
    ...claims.flatMap(claimEdges),
    ...concepts.flatMap(conceptEdges),
  ]
  for (const e of entityEdges) {
    const target = resolve(e.target)
    if (target && ids.has(e.source) && ids.has(target)) edges.push({ ...e, target })
  }

  for (const g of input.ghosts ?? []) {
    const id = `ghost:${g.id}`
    add({ id, kind: 'paper', label: g.title, year: g.year, ghost: true })
    for (const l of g.links)
      if (ids.has(nid.paper(l)))
        edges.push({ source: id, target: nid.paper(l), kind: 'cites', status: 'suggested' })
  }

  const degree = new Map<string, number>()
  for (const e of edges)
    for (const end of [e.source, e.target]) degree.set(end, (degree.get(end) ?? 0) + 1)
  return { nodes: nodes.map((n) => ({ ...n, degree: degree.get(n.id) ?? 0 })), edges }
}
