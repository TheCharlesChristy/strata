import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import {
  checkSuggestions,
  mergeSuggestions,
  openDimensions,
  type Dimension,
  type PaperStatus,
  type VaultManifest,
} from '@strata/core'
import type { Library } from './library'

/** Name stored with what Claude writes through the connector, shown next to it in Strata. */
export const AUTHOR = 'Claude (connector)'
const PDF_PAGES_PER_CALL = 15

const INSTRUCTIONS = `Strata is the user's literature-review app. This connector reads their Strata vault: projects with research questions and "dimensions" (things they code papers on, e.g. Methodology), and papers with metadata, abstracts, their own notes, coded values and PDFs.
Answer from the papers, not from memory, and quote them verbatim when you cite. Use read_paper_pdf for full text (it pages through long PDFs).
You can write two things, both kept apart from the user's own work: a summary (save_summary) and suggested dimension values (suggest_values). Suggestions are not values until the user accepts each one in Strata, so tell them to review them there.`

const text = (t: string) => ({ content: [{ type: 'text' as const, text: t }] })
const fail = (t: string) => ({ content: [{ type: 'text' as const, text: t }], isError: true })

const optionLabel = (d: Dimension | undefined, v: unknown) =>
  d?.options.find((o) => o.id === v)?.label ?? String(v)

function projectOf(m: VaultManifest, projectId: string | undefined) {
  const p = projectId
    ? m.projects.find((x) => x.id === projectId)
    : m.projects.find((x) => !x.archived)
  if (!p)
    throw new Error(
      projectId
        ? `No project "${projectId}". Call strata_overview for ids.`
        : 'The vault has no projects yet.',
    )
  return p
}

function describeDimension(d: Dimension): string {
  const kind = {
    single: 'one of',
    multi: 'any of',
    text: 'short text',
    longtext: 'long text',
    number: 'a number',
    yesno: 'yes/no',
    quality: 'a 1-5 rating',
  }[d.type]
  const options = d.options.length
    ? `: ${d.options.map((o) => `${o.id} = ${o.label}${o.definition ? ` (${o.definition})` : ''}`).join('; ')}`
    : ''
  return `- ${d.id} "${d.name}" (${kind}${options})${d.description ? ` — ${d.description}` : ''}`
}

/** The connector's tools over a vault. Kept separate from main.ts so tests can run them in memory. */
export function createServer(library: Library): McpServer {
  const server = new McpServer({ name: 'strata', version: '0.1.0' }, { instructions: INSTRUCTIONS })
  const guard =
    <A>(run: (args: A) => Promise<ReturnType<typeof text>>) =>
    async (args: A) => {
      try {
        return await run(args)
      } catch (err) {
        return fail(err instanceof Error ? err.message : String(err))
      }
    }

  server.registerTool(
    'strata_overview',
    {
      title: 'Strata overview',
      description:
        "The vault's projects with their research questions, dimensions (and option ids) and paper counts by reading status. Call this first.",
      annotations: { readOnlyHint: true },
    },
    guard(async () => {
      const m = await library.manifest()
      const papers = await library.papers()
      const parts = m.projects.map((p) => {
        const mine = papers.filter((x) => x.projects[p.id] && !x.projects[p.id]!.archived)
        const count = (s: PaperStatus) => mine.filter((x) => x.projects[p.id]!.status === s).length
        const rqs = m.researchQuestions
          .filter((q) => q.projectId === p.id)
          .sort((a, b) => a.order - b.order)
        const dims = m.dimensions
          .filter((d) => d.projectId === p.id)
          .sort((a, b) => a.order - b.order)
        return [
          `## Project ${p.id}: ${p.title}${p.archived ? ' (archived)' : ''}`,
          `Papers: ${mine.length} (${count('read')} read, ${count('reading')} reading, ${count('to-read')} to read)`,
          p.criteriaMd && `Inclusion/exclusion: ${p.criteriaMd}`,
          'Research questions:',
          ...(rqs.length ? rqs.map((q) => `- ${q.id} ${q.code}: ${q.text}`) : ['- none yet']),
          'Dimensions:',
          ...(dims.length ? dims.map(describeDimension) : ['- none yet']),
        ]
          .filter(Boolean)
          .join('\n')
      })
      return text(parts.join('\n\n') || 'The vault has no projects yet.')
    }),
  )

  server.registerTool(
    'list_papers',
    {
      title: 'List papers',
      description:
        'Papers in a project, one line each: id, year, status, title, and which dimensions are still uncoded. Filter by status, by a dimension that has no value yet, or by text in the title, abstract, notes or summary.',
      inputSchema: {
        projectId: z
          .string()
          .optional()
          .describe('Project id; defaults to the first active project'),
        status: z.enum(['to-read', 'reading', 'read', 'excluded']).optional(),
        uncodedDimension: z
          .string()
          .optional()
          .describe('Only papers with no value for this dimension id'),
        query: z.string().optional().describe('Case-insensitive text to look for'),
        limit: z.number().int().min(1).max(500).default(100),
      },
      annotations: { readOnlyHint: true },
    },
    guard(async ({ projectId, status, uncodedDimension, query, limit }) => {
      const m = await library.manifest()
      const project = projectOf(m, projectId)
      const dims = m.dimensions.filter((d) => d.projectId === project.id)
      const q = query?.toLowerCase()
      const rows = (await library.papers())
        .filter((p) => p.projects[project.id] && !p.projects[project.id]!.archived)
        .filter((p) => !status || p.projects[project.id]!.status === status)
        .filter(
          (p) =>
            !uncodedDimension || !(p.projects[project.id]!.values[uncodedDimension]?.length ?? 0),
        )
        .filter(
          (p) =>
            !q ||
            [p.title, p.abstract, p.notes, p.aiSummary?.text].some((t) =>
              t?.toLowerCase().includes(q),
            ),
        )
        .sort((a, b) => a.title.localeCompare(b.title))
      const lines = rows.slice(0, limit).map((p) => {
        const open = openDimensions(p, project.id, dims).map((d) => d.name)
        return `${p.id} | ${p.year ?? '----'} | ${p.projects[project.id]!.status} | ${p.title}${open.length ? ` | uncoded: ${open.join(', ')}` : ''}`
      })
      const more =
        rows.length > limit ? `\n…and ${rows.length - limit} more; raise limit or filter.` : ''
      return text(`${rows.length} paper(s) in ${project.title}\n${lines.join('\n')}${more}`)
    }),
  )

  server.registerTool(
    'get_paper',
    {
      title: 'Get paper',
      description:
        "One paper's metadata, abstract, the user's notes, research-question links, coded values (with quotes), AI summary, pending suggestions, and whether a PDF is attached.",
      inputSchema: {
        paperId: z.string(),
        projectId: z
          .string()
          .optional()
          .describe('Project for links and values; defaults to the first active project'),
      },
      annotations: { readOnlyHint: true },
    },
    guard(async ({ paperId, projectId }) => {
      const m = await library.manifest()
      const project = projectOf(m, projectId)
      const p = await library.paper(paperId)
      if (!p) return fail(`No paper "${paperId}".`)
      const data = p.projects[project.id]
      const dims = m.dimensions.filter((d) => d.projectId === project.id)
      const pdf = await library.pdf(p.id, 1, 0)
      const lines = [
        `# ${p.title}`,
        `id: ${p.id}`,
        `Authors: ${p.authors.map((a) => [a.given, a.family].filter(Boolean).join(' ')).join(', ') || 'unknown'}`,
        [p.year, p.venue, p.doi && `doi:${p.doi}`].filter(Boolean).join(' · '),
        `PDF: ${pdf ? `${pdf.pages} pages (use read_paper_pdf)` : 'not attached'}`,
        p.abstract && `\n## Abstract\n${p.abstract}`,
      ]
      if (data) {
        lines.push(`\n## In project "${project.title}"`, `Status: ${data.status}`)
        const rqs = data.rqs.map((l) => {
          const q = m.researchQuestions.find((x) => x.id === l.rq)
          return `- ${q?.code ?? l.rq} (${l.relevance}): ${q?.text ?? ''}`
        })
        lines.push('Research questions:', ...(rqs.length ? rqs : ['- none']))
        lines.push('Coded values:')
        for (const d of dims) {
          const vs = data.values[d.id] ?? []
          lines.push(
            vs.length
              ? `- ${d.name}: ${vs.map((v) => `${optionLabel(d, v.value)}${v.quote ? ` ("${v.quote}"${v.page ? `, p. ${v.page}` : ''})` : ''}`).join('; ')}`
              : `- ${d.name}: (not coded)`,
          )
        }
      } else lines.push(`\nNot part of project "${project.title}".`)
      const pending = (p.aiSuggestions ?? []).filter((s) => s.projectId === project.id)
      if (pending.length)
        lines.push(
          '\n## Suggestions waiting for the user',
          ...pending.map((s) => `- ${dims.find((d) => d.id === s.dimensionId)?.name}: ${s.label}`),
        )
      if (p.notes.trim()) lines.push(`\n## The user's notes\n${p.notes.trim()}`)
      if (p.aiSummary) lines.push(`\n## AI summary (${p.aiSummary.model})\n${p.aiSummary.text}`)
      return text(lines.filter(Boolean).join('\n'))
    }),
  )

  server.registerTool(
    'read_paper_pdf',
    {
      title: 'Read paper PDF',
      description: `Text of a paper's attached PDF, ${PDF_PAGES_PER_CALL} pages per call. The reply says how many pages there are; call again with the next fromPage to continue.`,
      inputSchema: { paperId: z.string(), fromPage: z.number().int().min(1).default(1) },
      annotations: { readOnlyHint: true },
    },
    guard(async ({ paperId, fromPage }) => {
      const r = await library.pdf(paperId, fromPage, fromPage + PDF_PAGES_PER_CALL - 1)
      if (!r) return fail(`Paper "${paperId}" has no PDF attached. Use get_paper for its abstract.`)
      if (fromPage > r.pages) return fail(`The PDF has only ${r.pages} pages.`)
      const to = fromPage + r.text.length - 1
      const body = r.text.map((t, i) => `[Page ${fromPage + i}]\n${t}`).join('\n\n')
      const next =
        to < r.pages
          ? `\n\n(Pages ${fromPage}-${to} of ${r.pages}. Continue with fromPage ${to + 1}.)`
          : `\n\n(End of document, ${r.pages} pages.)`
      return text(body + next)
    }),
  )

  server.registerTool(
    'save_summary',
    {
      title: 'Save summary',
      description:
        "Saves a summary of a paper to its separate AI summary in Strata (replacing an earlier AI summary). It never touches the user's own notes. Keep it under about 200 words.",
      inputSchema: { paperId: z.string(), summary: z.string().min(1) },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    guard(async ({ paperId, summary }) => {
      const ok = await library.update(paperId, (p) => {
        p.aiSummary = { text: summary.trim(), model: AUTHOR, createdAt: new Date().toISOString() }
      })
      return ok
        ? text(`Saved. It shows in Strata's side panel for this paper, marked as AI.`)
        : fail(`No paper "${paperId}".`)
    }),
  )

  server.registerTool(
    'suggest_values',
    {
      title: 'Suggest dimension values',
      description:
        'Suggests values for dimensions a paper has not been coded on yet. Each needs a short verbatim quote from the paper and one sentence of reasoning. Use option ids from strata_overview for choice dimensions. Nothing changes until the user accepts each suggestion in Strata.',
      inputSchema: {
        paperId: z.string(),
        projectId: z.string(),
        suggestions: z
          .array(
            z.object({
              dimensionId: z.string(),
              value: z.string().describe('Option id, number, "yes"/"no", or short text'),
              quote: z.string().describe('Verbatim passage from the paper'),
              page: z.number().int().optional(),
              reason: z.string(),
            }),
          )
          .min(1),
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    guard(async ({ paperId, projectId, suggestions }) => {
      const m = await library.manifest()
      const project = projectOf(m, projectId)
      const p = await library.paper(paperId)
      if (!p) return fail(`No paper "${paperId}".`)
      if (!p.projects[project.id])
        return fail(`Paper "${paperId}" is not part of project "${project.title}".`)
      const open = openDimensions(p, project.id, m.dimensions)
      const checked = checkSuggestions(suggestions, open)
      const createdAt = new Date().toISOString()
      await library.update(paperId, (paper) => {
        paper.aiSuggestions = mergeSuggestions(
          paper,
          checked.map((s) => ({ ...s, projectId: project.id, model: AUTHOR, createdAt })),
        )
      })
      const skipped = suggestions.length - checked.length
      return text(
        `Stored ${checked.length} suggestion(s) for the user to review in Strata (paper side panel, "Claude").` +
          (skipped
            ? ` Skipped ${skipped}: only dimensions that are still uncoded, valid option ids, numbers, yes/no, and suggestions with a quote are kept. Open dimensions: ${open.map((d) => d.id).join(', ') || 'none'}.`
            : ''),
      )
    }),
  )

  return server
}
