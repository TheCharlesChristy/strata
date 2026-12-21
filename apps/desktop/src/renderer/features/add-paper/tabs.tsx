import { useRef, useState } from 'react'
import type { ImportRef } from '@strata/core'
import { Button } from '@strata/ui'
import { resolveRef } from './net'
import { ACCEPTED } from './state'

export interface TabProps {
  /** Hands the next step's promise to the dialog, which shows progress and errors. */
  submit(work: () => Promise<{ refs?: ImportRef[]; files?: File[] }>): void
}

/** Paste identifiers or links, or choose files. Dropping files anywhere also works. */
export function QuickAdd({ submit }: TabProps) {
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
          Add
        </Button>
      </form>
      <p className="addp-hint">Separate several with spaces.</p>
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
    </div>
  )
}
