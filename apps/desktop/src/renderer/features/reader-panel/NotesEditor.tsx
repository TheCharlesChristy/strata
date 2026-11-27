import { useEffect, useRef, useState } from 'react'

const DELAY_MS = 700

/**
 * Markdown notes with autosave: saves shortly after typing stops, on blur and on unmount.
 * `saved` is the file's current content; it only replaces the text while there are no unsaved edits.
 */
export function NotesEditor({
  saved,
  save,
}: {
  saved: string
  save: (notes: string) => Promise<unknown>
}) {
  const [text, setText] = useState(saved)
  const [state, setState] = useState<'saved' | 'unsaved' | 'failed'>('saved')
  const latest = useRef(text)
  const lastSaved = useRef(saved)
  latest.current = text

  const flush = () => {
    const notes = latest.current
    if (notes === lastSaved.current) return
    lastSaved.current = notes
    save(notes).then(
      () => setState((s) => (latest.current === notes ? 'saved' : s)),
      () => {
        lastSaved.current = saved // retry on the next edit
        setState('failed')
      },
    )
  }

  useEffect(() => {
    if (text === lastSaved.current && saved !== text) {
      lastSaved.current = saved
      setText(saved)
    }
  }, [saved, text])

  useEffect(() => {
    if (text === lastSaved.current) return
    setState('unsaved')
    const timer = setTimeout(flush, DELAY_MS)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- flush reads refs
  }, [text])

  // eslint-disable-next-line react-hooks/exhaustive-deps -- flush on unmount only
  useEffect(() => flush, [])

  return (
    <div className="rp-notes">
      <textarea
        id="reader-notes"
        value={text}
        placeholder="Write notes in Markdown. They save automatically."
        aria-label="Notes"
        onChange={(e) => setText(e.target.value)}
        onBlur={flush}
      />
      <span className="rp-hint" role="status">
        {state === 'saved'
          ? 'Saved'
          : state === 'unsaved'
            ? 'Saving…'
            : 'Could not save, will retry'}
      </span>
    </div>
  )
}
