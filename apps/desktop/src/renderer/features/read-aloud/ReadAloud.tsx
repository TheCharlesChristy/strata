import { useEffect, useRef, type KeyboardEvent, type MouseEvent } from 'react'
import { Button, Icon, type IconName } from '@strata/ui'
import { createStore, useStore } from '../../lib/store'
import { toast } from '../../toasts/toasts'
import { pause, resume, seek, skip, speak, speech, stop, type Speech } from './engine'
import { findText, reveal, showHighlight } from './highlight'
import type { Part } from './text'

/** Owners whose controls are on screen; the mini player covers everyone else. */
const onScreen = createStore<ReadonlySet<string>>(new Set())

/** Where the spoken text is on screen, so it can be highlighted as it is read. */
export interface Follow {
  root(): Element | null
  /** Brings the page of a PDF piece on screen (pages off screen are not rendered). */
  page?(n: number): void
}

interface Props {
  /** Unique per thing read, e.g. `reader:<paperId>`. */
  owner: string
  title: string
  getParts(): Promise<Part[]>
  label?: string
  /** A key (no modifiers) that starts, pauses and resumes, e.g. "l". */
  hotkey?: string
  /** Stop when these controls leave the screen (otherwise the mini player takes over). */
  stopOnLeave?: boolean
  follow?: Follow
}

const toggle = () => {
  if (speech.get().status === 'paused') resume()
  else pause()
}

/** Listen, then a player: previous / play-pause / next / stop and a bar of played and generated. */
export function ReadAloud(props: Props) {
  const { owner, title, getParts, label = 'Listen', hotkey, stopOnLeave, follow } = props
  const s = useStore(speech)
  const mine = s.owner === owner && s.status !== 'idle'

  const start = async () => {
    const [parts, settings] = await Promise.all([getParts(), window.strata.settings.get()])
    if (!parts.length) return toast('There is no text to read here')
    speak(owner, title, parts, {
      voice: settings.voice,
      speed: settings.speechRate,
      onError: (m) => toast(`Read aloud stopped: ${m}`),
    })
  }
  const latest = useRef(() => {})
  latest.current = () => (mine ? toggle() : void start())

  useEffect(() => {
    onScreen.set((set) => new Set(set).add(owner))
    return () => {
      onScreen.set((set) => new Set([...set].filter((o) => o !== owner)))
      if (stopOnLeave && speech.get().owner === owner) stop()
    }
  }, [owner, stopOnLeave])

  useEffect(() => {
    if (!hotkey) return
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key.toLowerCase() !== hotkey || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target instanceof Element ? e.target : null
      if (t?.closest('input, textarea, select, [contenteditable]')) return
      e.preventDefault()
      latest.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [hotkey])

  useFollow(mine ? s.part : null, follow)

  const key = hotkey ? ` (${hotkey.toUpperCase()})` : ''
  if (!mine)
    return (
      <div className="ra">
        <Button variant="primary" className="ra-listen" onClick={() => latest.current()}>
          <Icon name="play" size={16} /> {label}
          {key}
        </Button>
      </div>
    )
  return (
    <div className="ra ra-player" role="region" aria-label="Read aloud">
      <div className="ra-controls">
        <IconButton icon="previous" label="Previous sentence" onClick={() => skip(-1)} />
        <IconButton
          icon={s.status === 'paused' ? 'play' : 'pause'}
          label={(s.status === 'paused' ? 'Resume' : 'Pause') + key}
          onClick={toggle}
          main
        />
        <IconButton icon="next" label="Next sentence" onClick={() => skip(1)} />
        <IconButton icon="stop" label="Stop" onClick={stop} />
        <span className="ra-count">
          {s.index + 1} of {s.total}
        </span>
      </div>
      <Bar s={s} />
      <p className="ra-status" aria-live="polite">
        {statusText(s)}
      </p>
    </div>
  )
}

function statusText(s: Speech): string {
  if (s.status === 'loading')
    return s.progress === null
      ? 'Starting the voice…'
      : `Loading the voice model · ${Math.round(s.progress * 100)}%`
  if (s.status === 'waiting') return 'Generating the next sentence…'
  if (s.status === 'paused') return 'Paused'
  const ahead = s.ready - s.index - 1
  return ahead > 0 ? `${ahead} sentence${ahead === 1 ? '' : 's'} ready ahead` : 'Reading'
}

function IconButton(p: { icon: IconName; label: string; onClick(): void; main?: boolean }) {
  return (
    <button
      className={p.main ? 'ra-icon ra-main' : 'ra-icon'}
      aria-label={p.label}
      title={p.label}
      onClick={p.onClick}
    >
      <Icon name={p.icon} size={p.main ? 20 : 16} />
    </button>
  )
}

/** Played (solid) and generated ahead (light) of the whole text; click or arrow keys to move. */
function Bar({ s, thin }: { s: Speech; thin?: boolean }) {
  const pct = (n: number) => `${(100 * n) / Math.max(1, s.total)}%`
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    seek(Math.floor(((e.clientX - box.left) / box.width) * s.total))
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = ({ ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key]
    if (!by) return
    e.preventDefault()
    skip(by)
  }
  return (
    <div
      className={thin ? 'ra-bar ra-thin' : 'ra-bar'}
      role="slider"
      tabIndex={0}
      aria-label="Position"
      aria-valuemin={1}
      aria-valuemax={s.total}
      aria-valuenow={s.index + 1}
      aria-valuetext={`Sentence ${s.index + 1} of ${s.total}`}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <i className="ra-ready" style={{ left: pct(s.index), width: pct(s.ready - s.index) }} />
      <i className="ra-played" style={{ width: pct(s.index) }} />
    </div>
  )
}

/**
 * Highlights the piece being read inside `follow.root()` and keeps it in view, unless the user
 * scrolled in the last few seconds. Re-applies when the text re-renders (PDF pages come and go).
 */
function useFollow(part: Part | null, follow: Follow | undefined) {
  const userScrolled = useRef(0)
  useEffect(() => {
    const root = follow?.root()
    if (!part || !follow || !root) return
    if (part.page) follow.page?.(part.page)
    let shown = false
    const apply = () => {
      const range = findText(root, part.text)
      showHighlight(range)
      if (range && !shown && Date.now() - userScrolled.current > 6000) reveal(range)
      shown ||= !!range
    }
    apply()
    let frame = 0
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(apply)
    })
    observer.observe(root, { childList: true, subtree: true })
    const mark = () => (userScrolled.current = Date.now())
    root.addEventListener('wheel', mark, { passive: true })
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      root.removeEventListener('wheel', mark)
      showHighlight(null)
    }
  }, [part, follow])
}

/** Keeps reading visible and controllable after leaving the screen it started on. */
export function MiniPlayer() {
  const s = useStore(speech)
  const shown = useStore(onScreen)
  if (s.status === 'idle' || (s.owner && shown.has(s.owner))) return null
  return (
    <div className="ra-mini" role="region" aria-label="Read aloud">
      <div className="ra-mini-row">
        <span className="ra-mini-title" title={s.title}>
          {s.status === 'loading' ? statusText(s) : s.title}
        </span>
        <IconButton
          icon={s.status === 'paused' ? 'play' : 'pause'}
          label={s.status === 'paused' ? 'Resume' : 'Pause'}
          onClick={toggle}
        />
        <IconButton icon="stop" label="Stop" onClick={stop} />
      </div>
      <Bar s={s} thin />
    </div>
  )
}
