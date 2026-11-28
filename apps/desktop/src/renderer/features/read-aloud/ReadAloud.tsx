import { useEffect, useRef } from 'react'
import { Button } from '@strata/ui'
import { createStore, useStore } from '../../lib/store'
import { toast } from '../../toasts/toasts'
import { pause, resume, speak, speech, stop, type Speech } from './engine'

/** Owners whose controls are on screen; the mini player covers everyone else. */
const onScreen = createStore<ReadonlySet<string>>(new Set())

function statusText(s: Speech): string | null {
  if (s.status !== 'loading') return s.sentence
  return s.progress === null
    ? 'Preparing the voice…'
    : `Loading the voice model · ${Math.round(s.progress * 100)}%`
}

interface Props {
  /** Unique per thing read, e.g. `reader:<paperId>`. */
  owner: string
  title: string
  getText(): Promise<string>
  label?: string
  /** A key (no modifiers) that starts, pauses and resumes, e.g. "l". */
  hotkey?: string
  /** Stop when these controls leave the screen (otherwise the mini player takes over). */
  stopOnLeave?: boolean
}

/** Listen / Pause / Resume / Stop for one text, with the sentence being read. */
export function ReadAloud({ owner, title, getText, label = 'Listen', hotkey, stopOnLeave }: Props) {
  const s = useStore(speech)
  const mine = s.owner === owner && s.status !== 'idle'

  const start = async () => {
    const [text, settings] = await Promise.all([getText(), window.strata.settings.get()])
    if (!text.trim()) return toast('There is no text to read here')
    speak(owner, title, text, {
      voice: settings.voice,
      speed: settings.speechRate,
      onError: (m) => toast(`Read aloud stopped: ${m}`),
    })
  }
  const toggle = () => {
    const now = speech.get()
    if (now.owner !== owner || now.status === 'idle') void start()
    else if (now.status === 'playing') pause()
    else if (now.status === 'paused') resume()
  }
  const latest = useRef(toggle)
  latest.current = toggle

  useEffect(() => {
    onScreen.set((set) => new Set(set).add(owner))
    return () => {
      onScreen.set((set) => new Set([...set].filter((o) => o !== owner)))
      if (stopOnLeave && speech.get().owner === owner) stop()
    }
  }, [owner, stopOnLeave])

  useEffect(() => {
    if (!hotkey) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== hotkey || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target instanceof Element ? e.target : null
      if (t?.closest('input, textarea, select, [contenteditable]')) return
      e.preventDefault()
      latest.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hotkey])

  const key = hotkey ? ` (${hotkey.toUpperCase()})` : ''
  return (
    <div className="ra" aria-live="polite">
      <div className="ra-buttons">
        {!mine ? (
          <Button onClick={toggle}>
            ▶ {label}
            {key}
          </Button>
        ) : (
          <>
            {s.status !== 'loading' && (
              <Button onClick={toggle}>
                {s.status === 'playing' ? `Pause${key}` : `Resume${key}`}
              </Button>
            )}
            <Button onClick={stop}>Stop</Button>
          </>
        )}
      </div>
      {mine && <p className="ra-status">{statusText(s)}</p>}
    </div>
  )
}

/** Keeps reading visible and stoppable after leaving the screen it started on. */
export function MiniPlayer() {
  const s = useStore(speech)
  const shown = useStore(onScreen)
  if (s.status === 'idle' || (s.owner && shown.has(s.owner))) return null
  return (
    <div className="ra-mini" role="region" aria-label="Read aloud">
      <span className="ra-mini-title" title={s.title}>
        {s.status === 'loading' ? statusText(s) : `Reading: ${s.title}`}
      </span>
      {s.status === 'playing' && <Button onClick={pause}>Pause</Button>}
      {s.status === 'paused' && <Button onClick={resume}>Resume</Button>}
      <Button onClick={stop}>Stop</Button>
    </div>
  )
}
