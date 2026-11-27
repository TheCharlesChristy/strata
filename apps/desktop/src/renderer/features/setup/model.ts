import { slugify, uniqueId } from '@strata/core'
import type {
  Dimension,
  DimensionOption,
  DimensionType,
  Project,
  ResearchQuestion,
  VaultManifest,
} from '@strata/core'

/** Pure edits of the manifest. Each returns the next manifest; option merges/removals also say which paper values to migrate. */
export type Migration = {
  projectId: string
  dimensionId: string
  from: string[] | 'all'
  to: string | null
}
export interface Change {
  manifest: VaultManifest
  migrations?: Migration[]
  /** Research questions and projects deleted; papers drop their links and data for them. */
  removed?: { rqs?: string[]; projects?: string[] }
  /** Id of the entity the change created, when there is one. */
  id?: string
}

export const PALETTE = ['#3451C6', '#D9480F', '#0B7A75', '#B7791F', '#7048B6']
export const CHOICE_TYPES: readonly DimensionType[] = ['single', 'multi']
export const TYPE_LABELS: Record<DimensionType, string> = {
  single: 'Single choice',
  multi: 'Multiple choice',
  text: 'Short text',
  longtext: 'Long text',
  number: 'Number',
  yesno: 'Yes / no',
  quality: 'Quality rating',
}

const ids = (items: readonly { id: string }[]) => new Set(items.map((i) => i.id))
const newId = (label: string, fallback: string, taken: readonly { id: string }[]) =>
  uniqueId(slugify(label, 32) || fallback, ids(taken))
const byOrder = <T extends { order: number }>(items: readonly T[]) =>
  [...items].sort((a, b) => a.order - b.order)
const renumber = <T extends { order: number }>(items: T[]) =>
  items.map((item, order) => ({ ...item, order }))

/** `list` with the item at `index` moved by `delta` places (clamped). */
export function move<T>(list: readonly T[], index: number, delta: number): T[] {
  const to = Math.max(0, Math.min(list.length - 1, index + delta))
  const next = [...list]
  next.splice(to, 0, ...next.splice(index, 1))
  return next
}

export const rqsOf = (m: VaultManifest, projectId: string) =>
  byOrder(m.researchQuestions.filter((r) => r.projectId === projectId))
export const dimensionsOf = (m: VaultManifest, projectId: string) =>
  byOrder(m.dimensions.filter((d) => d.projectId === projectId))

// Projects

export function addProject(m: VaultManifest, title: string): Change {
  const id = newId(title, 'project', m.projects)
  return { manifest: { ...m, projects: [...m.projects, { id, title }] }, id }
}

export const updateProject = (m: VaultManifest, id: string, patch: Partial<Project>): Change => ({
  manifest: { ...m, projects: m.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)) },
})

/** Deletes an archived project with its questions and dimensions; its papers stay in the library. */
export const deleteProject = (m: VaultManifest, id: string): Change => ({
  manifest: {
    ...m,
    projects: m.projects.filter((p) => p.id !== id),
    researchQuestions: m.researchQuestions.filter((r) => r.projectId !== id),
    dimensions: m.dimensions.filter((d) => d.projectId !== id),
  },
  removed: { projects: [id] },
})

// Research questions

export function addRq(m: VaultManifest, projectId: string, text: string): Change {
  const rqs = rqsOf(m, projectId)
  const code = `RQ${rqs.length + 1}`
  const rq: ResearchQuestion = {
    id: newId(`${projectId}-${code}`, code, m.researchQuestions),
    projectId,
    code,
    text,
    kind: 'question',
    order: rqs.length,
  }
  return { manifest: { ...m, researchQuestions: [...m.researchQuestions, rq] }, id: rq.id }
}

export const updateRq = (
  m: VaultManifest,
  id: string,
  patch: Partial<Pick<ResearchQuestion, 'code' | 'text' | 'kind'>>,
): Change => ({
  manifest: {
    ...m,
    researchQuestions: m.researchQuestions.map((r) => (r.id === id ? { ...r, ...patch } : r)),
  },
})

export function moveRq(m: VaultManifest, id: string, delta: number): Change {
  const rq = m.researchQuestions.find((r) => r.id === id)!
  const rqs = rqsOf(m, rq.projectId)
  const sorted = renumber(move(rqs, rqs.indexOf(rq), delta))
  return {
    manifest: {
      ...m,
      researchQuestions: m.researchQuestions.map((r) => sorted.find((s) => s.id === r.id) ?? r),
    },
  }
}

export const deleteRq = (m: VaultManifest, id: string): Change => ({
  manifest: { ...m, researchQuestions: m.researchQuestions.filter((r) => r.id !== id) },
  removed: { rqs: [id] },
})

// Dimensions

export function addDimension(
  m: VaultManifest,
  projectId: string,
  name: string,
  type: DimensionType,
): Change {
  const dim: Dimension = {
    id: newId(`${projectId}-${name}`, 'dimension', m.dimensions),
    projectId,
    name,
    type,
    options: [],
    order: dimensionsOf(m, projectId).length,
  }
  return { manifest: { ...m, dimensions: [...m.dimensions, dim] }, id: dim.id }
}

/** A type change clears the coded values, unless both types are choice types (option ids still fit). */
export function updateDimension(
  m: VaultManifest,
  id: string,
  patch: Partial<Pick<Dimension, 'name' | 'description' | 'type' | 'colourByDefault'>>,
): Change {
  const old = m.dimensions.find((d) => d.id === id)!
  const retyped =
    patch.type !== undefined &&
    patch.type !== old.type &&
    !(CHOICE_TYPES.includes(patch.type) && CHOICE_TYPES.includes(old.type))
  return {
    manifest: {
      ...m,
      dimensions: m.dimensions.map((d) => {
        if (d.id !== id) return d
        const next = { ...d, ...patch }
        // Only choice types have options.
        return CHOICE_TYPES.includes(next.type) ? next : { ...next, options: [] }
      }),
    },
    migrations: retyped
      ? [{ projectId: old.projectId, dimensionId: id, from: 'all', to: null }]
      : undefined,
  }
}

/** Makes one dimension of the project the default colour-by (or none). */
export function setColourBy(m: VaultManifest, projectId: string, id: string | null): Change {
  return {
    manifest: {
      ...m,
      dimensions: m.dimensions.map((d) =>
        d.projectId === projectId ? { ...d, colourByDefault: d.id === id || undefined } : d,
      ),
    },
  }
}

export function moveDimension(m: VaultManifest, id: string, delta: number): Change {
  const dim = m.dimensions.find((d) => d.id === id)!
  const dims = dimensionsOf(m, dim.projectId)
  const sorted = renumber(move(dims, dims.indexOf(dim), delta))
  return {
    manifest: { ...m, dimensions: m.dimensions.map((d) => sorted.find((s) => s.id === d.id) ?? d) },
  }
}

export const deleteDimension = (m: VaultManifest, id: string): Change => ({
  manifest: { ...m, dimensions: m.dimensions.filter((d) => d.id !== id) },
  migrations: [
    {
      projectId: m.dimensions.find((d) => d.id === id)!.projectId,
      dimensionId: id,
      from: 'all',
      to: null,
    },
  ],
})

// Options. Ids are stable: renaming only changes the label, so no paper value needs to move.

const editOptions = (
  m: VaultManifest,
  dimensionId: string,
  edit: (options: DimensionOption[]) => DimensionOption[],
): VaultManifest => ({
  ...m,
  dimensions: m.dimensions.map((d) =>
    d.id === dimensionId ? { ...d, options: edit(d.options) } : d,
  ),
})

export function addOption(m: VaultManifest, dimensionId: string, label: string): Change {
  const dim = m.dimensions.find((d) => d.id === dimensionId)!
  const option: DimensionOption = {
    id: newId(label, 'option', dim.options),
    label,
    colour: PALETTE[dim.options.length % PALETTE.length],
  }
  return { manifest: editOptions(m, dimensionId, (o) => [...o, option]), id: option.id }
}

export const updateOption = (
  m: VaultManifest,
  dimensionId: string,
  id: string,
  patch: Partial<Omit<DimensionOption, 'id'>>,
): Change => ({
  manifest: editOptions(m, dimensionId, (o) =>
    o.map((x) => (x.id === id ? { ...x, ...patch } : x)),
  ),
})

export function moveOption(
  m: VaultManifest,
  dimensionId: string,
  id: string,
  delta: number,
): Change {
  return {
    manifest: editOptions(m, dimensionId, (o) =>
      move(
        o,
        o.findIndex((x) => x.id === id),
        delta,
      ),
    ),
  }
}

/** Removes an option; its coded values move to `into`, or are cleared when `into` is null. */
export const removeOption = (
  m: VaultManifest,
  dimensionId: string,
  id: string,
  into: string | null = null,
): Change => ({
  manifest: editOptions(m, dimensionId, (o) => o.filter((x) => x.id !== id)),
  migrations: [
    {
      projectId: m.dimensions.find((d) => d.id === dimensionId)!.projectId,
      dimensionId,
      from: [id],
      to: into,
    },
  ],
})
