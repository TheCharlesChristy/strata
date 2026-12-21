import { useRef, useState } from 'react'
import { normaliseDoi, parseAuthors, type ImportRef } from '@strata/core'
import { Button } from '@strata/ui'
import { resolveRef } from './net'
import { ACCEPTED } from './state'

export interface TabProps {
  /** Hands the next step's promise to the dialog, which shows progress and errors. */
  submit(work: () => Promise<{ refs?: ImportRef[]; files?: File[] }>): void
  /** Switches between the quick way and typing the details by hand. */
  onManual?(on: boolean): void
}

/** The quick way in: paste identifiers or links, or choose files. Dropping files anywhere also works. */
export function QuickAdd({ submit, onManual }: TabProps) {
  const [text, setText] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const go = () => {
    const inputs = text.split(/\s+/).filter(Boolean)
    if (!inputs.length) return
    submit(async () => ({ refs: await Promise.all(inputs.map(resolveRef)) }))
  }
  const pick = (list: FileList | null) => {
    const files = [...(list ?? [])].filter((f) => ACCEPTED.test(f.name))
    if (files.length) submit(async () => ({ files }))
  }
  return (
    <div className="addp-form">
      <form
        className="addp-paste"
        onSubmit={(e) => {
          e.preventDefault()
          go()
        }}
      >
        <input
          autoFocus
          aria-label="DOIs or links"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste a DOI or link, e.g. 10.1000/xyz123 or arxiv.org/abs/…"
        />
        <Button variant="primary" type="submit" disabled={!text.trim()}>
          Find
        </Button>
      </form>
      <p className="addp-hint">
        Separate several with spaces. You confirm before anything is added.
      </p>
      <div className="addp-or" aria-hidden="true">
        or
      </div>
      <button type="button" className="addp-drop" onClick={() => input.current?.click()}>
        <strong>Drop files here, or choose files</strong>
        <span>PDF, BibTeX, RIS or CSL-JSON. From Zotero, export a collection as BibTeX.</span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept=".pdf,.bib,.bibtex,.ris,.json"
        onChange={(e) => pick(e.target.files)}
      />
      <p className="addp-foot">
        <button type="button" className="link-btn" onClick={() => onManual?.(true)}>
          Enter details by hand
        </button>
      </p>
    </div>
  )
}

const FIELDS = [
  ['title', 'Title'],
  ['authors', 'Authors (Family, Given; …)'],
  ['year', 'Year'],
  ['venue', 'Journal or venue'],
  ['doi', 'DOI'],
  ['url', 'Link'],
] as const

export function ManualTab({ submit, onManual }: TabProps) {
  const [v, setV] = useState<Record<string, string>>({})
  const set = (k: string) => (e: { target: { value: string } }) =>
    setV((old) => ({ ...old, [k]: e.target.value }))
  return (
    <form
      className="addp-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!v.title?.trim()) return
        submit(async () => ({
          refs: [
            {
              meta: {
                title: v.title!.trim(),
                authors: parseAuthors(v.authors ?? ''),
                year: Number(v.year) || undefined,
                venue: v.venue?.trim() || undefined,
                doi: normaliseDoi(v.doi),
                url: v.url?.trim() || undefined,
                abstract: v.abstract?.trim() || undefined,
              },
              tags: [],
            },
          ],
        }))
      }}
    >
      {FIELDS.map(([k, label], i) => (
        <label key={k}>
          {label}
          <input autoFocus={i === 0} value={v[k] ?? ''} onChange={set(k)} />
        </label>
      ))}
      <label>
        Abstract
        <textarea rows={3} value={v.abstract ?? ''} onChange={set('abstract')} />
      </label>
      <div className="addp-actions">
        <Button type="button" onClick={() => onManual?.(false)}>
          Back
        </Button>
        <Button variant="primary" type="submit" disabled={!v.title?.trim()}>
          Continue
        </Button>
      </div>
    </form>
  )
}
