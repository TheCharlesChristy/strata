import { parse, stringify } from 'yaml'

const FENCE = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/

export interface MarkdownDoc {
  data: Record<string, unknown>
  body: string
}

/** Splits `---` YAML frontmatter from the markdown body. A file without frontmatter has empty data. */
export function parseMarkdown(text: string): MarkdownDoc {
  const m = FENCE.exec(text)
  if (!m) return { data: {}, body: text.trim() }
  const data: unknown = parse(m[1] ?? '')
  if (data !== null && (typeof data !== 'object' || Array.isArray(data)))
    throw new Error('Frontmatter must be a YAML mapping')
  return { data: (data ?? {}) as Record<string, unknown>, body: text.slice(m[0].length).trim() }
}

export function stringifyMarkdown({ data, body }: MarkdownDoc): string {
  const front = stringify(data, { lineWidth: 0 })
  return `---\n${front}---\n${body.trim() ? `\n${body.trim()}\n` : ''}`
}
