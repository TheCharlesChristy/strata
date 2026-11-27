import { cellText, type TableData, type TableRow } from './table'

export type ExportFormat = 'markdown' | 'latex' | 'csv'

export interface TextTable {
  headers: string[]
  body: string[][]
}

/** The table as plain text cells: title, authors, year, then one column per axis. */
export function textTable(table: TableData, rows: TableRow[]): TextTable {
  return {
    headers: ['Title', 'Authors', 'Year', ...table.axes.map((a) => a.label)],
    body: rows.map((r) => [
      r.title,
      r.authors,
      r.year === null ? '' : String(r.year),
      ...table.axes.map((a) => cellText(a, r)),
    ]),
  }
}

const csvCell = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s)
const mdCell = (s: string) => s.replaceAll('|', '\\|').replace(/\s*\n\s*/g, ' ')
const TEX_ESCAPES: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '&': '\\&',
  '%': '\\%',
  $: '\\$',
  '#': '\\#',
  _: '\\_',
  '{': '\\{',
  '}': '\\}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
}
const texCell = (s: string) => s.replace(/[\\&%$#_{}~^]/g, (c) => TEX_ESCAPES[c]!)

export function formatTable({ headers, body }: TextTable, format: ExportFormat): string {
  const all = [headers, ...body]
  if (format === 'csv') return all.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
  if (format === 'markdown') {
    const line = (r: string[]) => `| ${r.map(mdCell).join(' | ')} |`
    return [line(headers), line(headers.map(() => '---')), ...body.map(line)].join('\n') + '\n'
  }
  const row = (r: string[]) => `${r.map(texCell).join(' & ')} \\\\`
  return [
    `\\begin{tabular}{${'l'.repeat(headers.length)}}`,
    '\\hline',
    row(headers),
    '\\hline',
    ...body.map(row),
    '\\hline',
    '\\end{tabular}',
    '',
  ].join('\n')
}
