import { useRef, useState } from 'react'
import { normaliseDoi, parseAuthors, type ImportRef } from '@strata/core'
import { Button } from '@strata/ui'
import { netLookup } from './net'
import { ACCEPTED } from './state'

export interface TabProps {
  /** Hands the next step's promise to the dialog, which shows progress and errors. */
  submit(work: () => Promise<{ refs?: ImportRef[]; files?: File[] }>): void
}

export function DoiTab({ submit }: TabProps) {
  const lookup = netLookup()
  const [text, setText] = useState('')
  const go = () => {
    const inputs = text.split(/\s+/).filter(Boolean)
    if (!lookup || !inputs.length) return
    submit(async () => ({
      refs: await Promise.all(inputs.map(async (i) => ({ meta: await lookup(i), tags: [] }))),
    }))
  }
  return (
    <form
      className="addp-form"
      onSubmit={(e) => {
        e.preventDefault()
        go()
      }}
    >
      <label>
        DOIs or links
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="10.0000/example.1 or https://arxiv.org/abs/..."
          disabled={!lookup}
        />
      </label>
      <p className="addp-hint">
        {lookup
          ? 'Separate several with spaces. Metadata is looked up online; you confirm before anything is added.'
          : 'Looking up DOIs and links needs the online import, which is not available in this build. Import a file or add the paper by hand instead.'}
      </p>
      <Button variant="primary" type="submit" disabled={!lookup || !text.trim()}>
        Look up
      </Button>
    </form>
  )
}

export function FileTab({ submit }: TabProps) {
  const input = useRef<HTMLInputElement>(null)
  const pick = (list: FileList | null) => {
    const files = [...(list ?? [])].filter((f) => ACCEPTED.test(f.name))
    if (files.length) submit(async () => ({ files }))
  }
  return (
    <div className="addp-form">
      <button type="button" className="addp-drop" autoFocus onClick={() => input.current?.click()}>
        <strong>Choose files or drop them anywhere in the window</strong>
        <span>
          PDF, BibTeX (.bib), RIS or CSL-JSON (.json). Zotero: export a collection as BibTeX or
          CSL-JSON.
        </span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept=".pdf,.bib,.bibtex,.ris,.json"
        onChange={(e) => pick(e.target.files)}
      />
    </div>
  )
}

const FIELDS = [
  ['title', 'Title'],
  ['authors', 'Authors (Family, Given; ...)'],
  ['year', 'Year'],
  ['venue', 'Journal or venue'],
  ['doi', 'DOI'],
  ['url', 'Link'],
] as const

export function ManualTab({ submit }: TabProps) {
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
      <Button variant="primary" type="submit" disabled={!v.title?.trim()}>
        Continue
      </Button>
    </form>
  )
}
