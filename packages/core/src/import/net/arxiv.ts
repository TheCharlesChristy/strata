import type { Http } from './http'
import { fail, ok, type NetResult, type PaperMeta } from './types'

const squash = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
const tag = (xml: string, name: string) =>
  new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`).exec(xml)?.[1]

/** Splits "Given Names Family" (arXiv gives display names only). */
function author(name: string) {
  const parts = name.split(' ')
  return parts.length > 1
    ? { family: parts[parts.length - 1]!, given: parts.slice(0, -1).join(' ') }
    : { family: name }
}

export async function arxivById(http: Http, id: string): Promise<NetResult<PaperMeta>> {
  const res = await http.get(`https://export.arxiv.org/api/query?id_list=${encodeURIComponent(id)}`)
  if (!res.ok) return res
  const entry = tag(res.value, 'entry')
  const title = entry && tag(entry, 'title')
  // An unknown id still yields an <entry> whose title is "Error".
  if (!entry || !title || squash(title) === 'Error')
    return fail('not-found', `arXiv has no paper ${id}`)
  const published = tag(entry, 'published')
  const doi = tag(entry, 'arxiv:doi')
  return ok({
    title: squash(title),
    authors: [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)].map((m) =>
      author(squash(m[1]!)),
    ),
    year: published ? Number(published.slice(0, 4)) : undefined,
    venue: 'arXiv',
    type: 'preprint',
    arxivId: id,
    doi: doi ? squash(doi).toLowerCase() : undefined,
    url: `https://arxiv.org/abs/${id}`,
    abstract: squash(tag(entry, 'summary') ?? '') || undefined,
  })
}
