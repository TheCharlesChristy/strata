import type Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import type { Dimension, Paper } from '@strata/core'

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
