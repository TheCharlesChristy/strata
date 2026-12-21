import type { Paper, VaultManifest } from '@strata/core'

/** One thing a paper can be connected to from the palette. */
export interface Choice {
  key: string
  label: string
  colour: string
}

/** The set of choices behind the graph's colour-by: a choice dimension's options, or the RQs. */
export interface Coding {
  /** Dimension id, or `rq`. */
  id: string
  name: string
  multi: boolean
  choices: Choice[]
}

const cat = (i: number) => `var(--cat-${(i % 5) + 1})`

/** Resolves the colour-by id (undefined = the project's default dimension) to its choices. */
export function codingFor(
  manifest: VaultManifest,
  projectId: string,
  colourBy: string | undefined,
): Coding | null {
  if (colourBy === 'rq') {
    const rqs = manifest.researchQuestions
      .filter((q) => q.projectId === projectId)
      .sort((a, b) => a.order - b.order)
    return {
      id: 'rq',
      name: 'Research questions',
      multi: true,
      choices: rqs.map((q, i) => ({ key: q.id, label: `${q.code} ${q.text}`, colour: cat(i) })),
    }
  }
  const dims = manifest.dimensions
    .filter((d) => d.projectId === projectId && (d.type === 'single' || d.type === 'multi'))
    .sort((a, b) => a.order - b.order)
  const dim = dims.find((d) => d.id === colourBy) ?? dims.find((d) => d.colourByDefault) ?? dims[0]
  if (!dim) return null
  return {
    id: dim.id,
    name: dim.name,
    multi: dim.type === 'multi',
    choices: dim.options.map((o, i) => ({ key: o.id, label: o.label, colour: o.colour ?? cat(i) })),
  }
}

/**
 * Everything a paper can be tagged with in a project, in the order a reader thinks about it:
 * the research questions first, then every pick-one and pick-many category.
 */
export function allCodings(manifest: VaultManifest, projectId: string): Coding[] {
  const rq = codingFor(manifest, projectId, 'rq')
  const dims = manifest.dimensions
    .filter((d) => d.projectId === projectId && (d.type === 'single' || d.type === 'multi'))
    .sort((a, b) => a.order - b.order)
    .map((d) => codingFor(manifest, projectId, d.id))
    .filter((c): c is Coding => !!c && c.choices.length > 0)
  return rq && rq.choices.length ? [rq, ...dims] : dims
}

/** Keys of the choices the paper is currently connected to. */
export function selectedKeys(paper: Paper, projectId: string, coding: Coding): Set<string> {
  const data = paper.projects[projectId]
  if (!data) return new Set()
  return new Set(
    coding.id === 'rq'
      ? data.rqs.map((l) => l.rq)
      : (data.values[coding.id] ?? []).map((v) => String(v.value)),
  )
}
