import type Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import type { Dimension, Paper } from '@strata/core'
import type { ValueSuggestion } from '../../../shared/api'

/** Shared by every request, so it stays a stable, cacheable prefix. */
export const SYSTEM = `You help a researcher with a literature review in a desktop app called Strata.
You read one paper at a time and answer only from that paper: its PDF when attached, otherwise its title and abstract.
Never invent results, numbers or quotes. If the paper does not say something, leave it out.`

/** The paper as content blocks: the PDF (cached, so a second request on the same paper is cheap) and its metadata. */
export function paperBlocks(
  paper: Paper,
  pdf: Buffer | null,
): Anthropic.Beta.BetaContentBlockParam[] {
  const authors = paper.authors.map((a) => [a.given, a.family].filter(Boolean).join(' ')).join(', ')
  const meta = [
    `Title: ${paper.title}`,
    authors && `Authors: ${authors}`,
    paper.year && `Year: ${paper.year}`,
    paper.venue && `Venue: ${paper.venue}`,
    paper.abstract && `Abstract: ${paper.abstract}`,
  ]
    .filter(Boolean)
    .join('\n')
  const blocks: Anthropic.Beta.BetaContentBlockParam[] = []
  if (pdf)
    blocks.push({
      type: 'document',
      source: { type: 'base64', media_type: 'application/pdf', data: pdf.toString('base64') },
      cache_control: { type: 'ephemeral' },
    })
  blocks.push({ type: 'text', text: `<paper>\n${meta}\n</paper>` })
  return blocks
}

export const SUMMARY_TASK = `Summarise this paper for the researcher's literature review in plain prose, under 150 words: the question it asks, how it was studied, and what it found. Then add up to three short bullet points with the findings most worth citing. Use no headings.`

/** Dimensions the AI may fill: the project's dimensions that have no value for this paper yet. */
export function openDimensions(
  paper: Paper,
  projectId: string,
  dimensions: readonly Dimension[],
): Dimension[] {
  const values = paper.projects[projectId]?.values ?? {}
  return dimensions.filter(
    (d) => d.projectId === projectId && d.type !== 'longtext' && !(values[d.id]?.length ?? 0),
  )
}

function describe(d: Dimension): string {
  const head = `- id "${d.id}": ${d.name}${d.description ? ` (${d.description})` : ''}`
  switch (d.type) {
    case 'single':
    case 'multi':
      return `${head}. ${d.type === 'single' ? 'Pick at most one' : 'Pick any that apply'} of these option ids:\n${d.options
        .map(
          (o) =>
            `    "${o.id}" = ${o.label}${o.definition ? `: ${o.definition}` : ''}${o.includeRule ? ` (include when: ${o.includeRule})` : ''}`,
        )
        .join('\n')}`
    case 'number':
      return `${head}. A number, written with digits only.`
    case 'yesno':
      return `${head}. Answer "yes" or "no".`
    case 'quality':
      return `${head}. A rating from 1 (weak) to 5 (strong).`
    default:
      return `${head}. A short free-text value.`
  }
}

export function suggestTask(dimensions: readonly Dimension[]): string {
  return `Code this paper on the researcher's dimensions below. For each dimension the paper clearly supports, give a value, a short verbatim quote from the paper that supports it (with its page number if you read it from the PDF), and one sentence on why. Skip a dimension when the paper does not clearly support any value; an empty list is a fine answer.

Dimensions:
${dimensions.map(describe).join('\n')}`
}

export const SuggestionsSchema = z.object({
  suggestions: z.array(
    z.object({
      dimensionId: z.string(),
      value: z.string(),
      quote: z.string(),
      page: z.number().int().nullable(),
      reason: z.string(),
    }),
  ),
})

/**
 * Keeps only suggestions that fit the dimension (known option ids, real numbers, yes/no) and turns
 * them into typed values; anything malformed is dropped rather than shown.
 */
export function toSuggestions(
  raw: z.infer<typeof SuggestionsSchema>,
  dimensions: readonly Dimension[],
): ValueSuggestion[] {
  const out: ValueSuggestion[] = []
  for (const s of raw.suggestions) {
    const d = dimensions.find((x) => x.id === s.dimensionId)
    if (!d || !s.quote.trim()) continue
    const base = {
      dimensionId: d.id,
      quote: s.quote.trim(),
      reason: s.reason.trim(),
      ...(s.page ? { page: s.page } : {}),
    }
    const text = s.value.trim()
    if (d.type === 'single' && out.some((o) => o.dimensionId === d.id)) continue
    if (d.type === 'single' || d.type === 'multi') {
      const option = d.options.find(
        (o) => o.id === text || o.label.toLowerCase() === text.toLowerCase(),
      )
      if (option) out.push({ ...base, value: option.id, label: option.label })
    } else if (d.type === 'number' || d.type === 'quality') {
      const n = Number(text)
      if (Number.isFinite(n) && (d.type === 'number' || (n >= 1 && n <= 5)))
        out.push({ ...base, value: n, label: String(n) })
    } else if (d.type === 'yesno') {
      if (/^(yes|no)$/i.test(text))
        out.push({ ...base, value: /^yes$/i.test(text), label: text.toLowerCase() })
    } else if (text) out.push({ ...base, value: text, label: text })
  }
  return out
}
