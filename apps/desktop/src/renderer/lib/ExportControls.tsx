import { useState } from 'react'
import type { ExportFormat } from '@strata/core'
import { Menu } from './Menu'
import { toast } from '../toasts/toasts'

const FORMATS: { id: ExportFormat; label: string; ext: string; mime: string }[] = [
  { id: 'markdown', label: 'Markdown', ext: 'md', mime: 'text/markdown' },
  { id: 'latex', label: 'LaTeX', ext: 'tex', mime: 'application/x-tex' },
  { id: 'csv', label: 'CSV', ext: 'csv', mime: 'text/csv' },
]

export function download(name: string, text: string, mime: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: mime }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

interface Props {
  /** What is exported, e.g. "12 papers"; shown in the panel. */
  scope: string
  /** File name without extension. */
  file: string
  output(format: ExportFormat): string
}

/** An Export menu: pick a format, then copy to the clipboard or save a file. Shared by the table and matrix. */
export function ExportControls({ scope, file, output }: Props) {
  const [format, setFormat] = useState<ExportFormat>('markdown')
  const fmt = FORMATS.find((f) => f.id === format)!
  return (
    <Menu label="Export" align="end" className="export-menu">
      {(close) => (
        <div className="menu-group">
          <span>Export {scope}</span>
          <select
            aria-label="Export format"
            value={format}
            onChange={(e) => setFormat(e.target.value as ExportFormat)}
          >
            {FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
          <div className="row">
            <button
              className="btn"
              onClick={() => {
                void navigator.clipboard
                  .writeText(output(format))
                  .then(() => toast('Copied to clipboard'))
                close()
              }}
            >
              Copy
            </button>
            <button
              className="btn"
              onClick={() => {
                download(`${file}.${fmt.ext}`, output(format), fmt.mime)
                toast(`Exported ${scope} as ${fmt.label}`)
                close()
              }}
            >
              Save file
            </button>
          </div>
        </div>
      )}
    </Menu>
  )
}
