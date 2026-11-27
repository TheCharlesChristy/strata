import type { Claim, Paper } from '../model/types'
import type { VaultManifest } from './manifest'

export type ProjectExportFormat = 'json' | 'csv'

const cell = (v: unknown) => {
  const s = String(v ?? '')
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** One project as a file others can read: JSON with everything, or a CSV of its papers with coded values. */
export function exportProjectData(
  manifest: VaultManifest,
  projectId: string,
  papers: Paper[],
  claims: Claim[],
  format: ProjectExportFormat,
): string {
  const project = manifest.projects.find((p) => p.id === projectId)
  if (!project) throw new Error('Unknown project')
  const dimensions = manifest.dimensions.filter((d) => d.projectId === projectId)
  const inProject = papers.filter((p) => p.projects[projectId])
  if (format === 'json')
    return JSON.stringify(
      {
        project,
        researchQuestions: manifest.researchQuestions.filter((q) => q.projectId === projectId),
        dimensions,
        papers: inProject,
        claims: claims.filter((c) => c.projectId === projectId),
      },
      null,
      2,
    )
  const label = (dimId: string, value: string | number | boolean) =>
    dimensions.find((d) => d.id === dimId)?.options.find((o) => o.id === value)?.label ?? value
  const head = [
    'id',
    'title',
    'authors',
    'year',
    'venue',
    'doi',
    'status',
    ...dimensions.map((d) => d.name),
  ]
  const rows = inProject.map((p) => {
    const data = p.projects[projectId]!
    return [
      p.id,
      p.title,
      p.authors.map((a) => [a.family, a.given].filter(Boolean).join(', ')).join('; '),
      p.year,
      p.venue,
      p.doi,
      data.status,
      ...dimensions.map((d) =>
        (data.values[d.id] ?? []).map((v) => label(d.id, v.value)).join('; '),
      ),
    ]
  })
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\n') + '\n'
}
