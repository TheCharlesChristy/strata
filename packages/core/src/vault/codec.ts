import type { Claim, Concept, Paper, PaperProjectData } from '../model/types'
import { parseMarkdown, stringifyMarkdown } from './markdown'

/** Entity <-> markdown file. The id is always the file name; frontmatter `id` is for human readers. */

const now = () => new Date(0).toISOString()
const asArray = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])

function normaliseProject(raw: Partial<PaperProjectData> | null): PaperProjectData {
  return {
    ...raw,
    status: raw?.status ?? 'to-read',
    rqs: asArray(raw?.rqs),
    values: { ...raw?.values },
  }
}

export function encodePaper(p: Paper): string {
  const { notes, ...data } = p
  return stringifyMarkdown({ data, body: notes })
}

export function decodePaper(id: string, text: string): Paper {
  const { data, body } = parseMarkdown(text)
  const d = data as Partial<Paper>
  const projects: Paper['projects'] = {}
  for (const [pid, raw] of Object.entries(d.projects ?? {})) projects[pid] = normaliseProject(raw)
  return {
    ...d,
    id,
    title: d.title ?? id,
    authors: asArray(d.authors),
    addedAt: d.addedAt ?? now(),
    projects,
    notes: body,
  }
}

export function encodeClaim(c: Claim): string {
  const { discussion, ...data } = c
  return stringifyMarkdown({ data, body: discussion })
}

export function decodeClaim(id: string, text: string): Claim {
  const { data, body } = parseMarkdown(text)
  const d = data as Partial<Claim>
  return {
    ...d,
    id,
    projectId: d.projectId ?? '',
    text: d.text ?? id,
    rqIds: asArray(d.rqIds),
    createdFrom: d.createdFrom ?? 'manual',
    createdAt: d.createdAt ?? now(),
    evidence: asArray(d.evidence),
    discussion: body,
  }
}

export function encodeConcept(c: Concept): string {
  const { body, ...data } = c
  return stringifyMarkdown({ data, body })
}

export function decodeConcept(id: string, text: string): Concept {
  const { data, body } = parseMarkdown(text)
  const d = data as Partial<Concept>
  return {
    ...d,
    id,
    projectId: d.projectId ?? '',
    title: d.title ?? id,
    createdAt: d.createdAt ?? now(),
    body,
  }
}
