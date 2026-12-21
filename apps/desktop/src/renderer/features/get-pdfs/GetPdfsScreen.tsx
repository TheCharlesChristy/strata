import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Icon } from '@strata/ui'
import type { FreeFindProgress, MissingPdf, WatchState } from '../../../shared/api/getPdfs'
import { Slot } from '../../registries/slots'
import { goBack, navigate } from '../../shell/router'
import { useSelection } from '../../stores/selection'
import { toast } from '../../toasts/toasts'

const POLL_MS = 1500
const api = () => window.strata.getPdfs
const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

/**
 * Fills in missing PDFs: free legal copies automatically, then the rest one at a time with the user's
 * university login, either in Strata's own browser (one click per paper, then on to the next) or in
 * their own browser with Strata watching the Downloads folder.
 */
export function GetPdfsScreen() {
  const { projectId } = useSelection()
  const [queue, setQueue] = useState<MissingPdf[] | null>(null)
  const [free, setFree] = useState<FreeFindProgress | null>(null)
  const [watch, setWatch] = useState<WatchState | null>(null)
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())
  const [browsing, setBrowsing] = useState(false)
  const attachedCount = useRef(0)

  const refresh = useCallback(async () => {
    if (!projectId) return
    setQueue(await api().missing(projectId))
  }, [projectId])

  useEffect(() => {
    void refresh()
    void api()
      .watchState()
      .then((w) => {
        attachedCount.current = w.attached.length
        setWatch(w)
      })
    void api().freeProgress().then(setFree)
  }, [refresh])

  // Poll while something runs: the free search, or the Downloads watcher.
  const active = !!free?.running || !!watch?.watching
  useEffect(() => {
    if (!active) return
    const timer = setInterval(async () => {
      const [w, f] = await Promise.all([api().watchState(), api().freeProgress()])
      setWatch(w)
      setFree(f)
      if (w.attached.length !== attachedCount.current) {
        const fresh = w.attached.slice(0, w.attached.length - attachedCount.current)
        attachedCount.current = w.attached.length
        for (const a of fresh) toast(`PDF attached to "${a.title}"`)
        void refresh()
      }
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [active, refresh])

  if (!projectId) return null

  const findFree = async () => {
    setFree({
      running: true,
      done: 0,
      total: queue?.length ?? 0,
      found: 0,
      current: null,
      stopped: null,
    })
    try {
      setFree(await api().findFree(projectId))
    } catch (e) {
      toast(message(e))
    }
    await refresh()
  }
  const toggleWatch = async () => {
    try {
      if (watch?.watching) setWatch(await api().unwatch())
      else {
        const w = await api().watch(projectId)
        attachedCount.current = w.attached.length
        setWatch(w)
      }
    } catch (e) {
      toast(message(e))
    }
  }
  const open = async (paper: MissingPdf) => {
    if (!watch?.watching) await toggleWatch() // a page opened without the watcher would be wasted
    if (!(await api().openPage(paper.id))) toast('This paper has no link to open')
  }
  const assign = async (token: string, paperId: string | null) => {
    const res = await api().assign(token, paperId)
    if (!res.ok) toast(res.reason)
    setWatch(await api().watchState())
    void refresh()
  }

  const todo = queue ?? []
  const current = todo.find((p) => !skipped.has(p.id) && p.page) ?? null
  const rest = todo.filter((p) => p !== current)
  const unmatched = watch?.unmatched ?? []
  const skip = (id: string) => setSkipped((s) => new Set([...s, id]))

  if (browsing) {
    const left = todo.filter((p) => p.page && !skipped.has(p.id)).length
    return (
      <section className="get-pdfs-browse">
        <header className="get-pdfs-browse-bar">
          <Button variant="quiet" onClick={() => setBrowsing(false)}>
            <Icon name="back" size={14} /> List
          </Button>
          {current ? (
            <>
              <span className="get-pdfs-browse-title" title={current.title}>
                <strong>{current.title}</strong>
                <span className="get-pdfs-why">
                  {' '}
                  · {left} left{current.why ? ` · ${current.why}` : ''}
                </span>
              </span>
              <Button
                variant="quiet"
                title="If a site will not work in Strata: open it in your browser, save the PDF, and Strata picks it up from Downloads"
                onClick={() => void open(current)}
              >
                Open in my browser
              </Button>
              <Button variant="quiet" onClick={() => skip(current.id)}>
                Skip
              </Button>
            </>
          ) : (
            <span className="get-pdfs-browse-title">
              {todo.length ? 'No more papers to open.' : 'Every paper has a PDF.'}
            </span>
          )}
        </header>
        <p className="get-pdfs-hint">
          Sign in once with your university login; Strata remembers it. Then click <b>Get PDF</b>{' '}
          (or the page's own PDF button). Strata saves it to this paper and opens the next one.
        </p>
        {unmatched.map((u) => (
          <Unmatched key={u.token} item={u} papers={todo} onAssign={assign} />
        ))}
        {current?.page && (
          <div className="get-pdfs-browse-pane">
            <Slot
              name="reader.webview"
              paperId={current.id}
              url={current.page}
              autoSave
              onSaved={() => void refresh()}
            />
          </div>
        )}
      </section>
    )
  }

  return (
    <section className="get-pdfs">
      <header className="get-pdfs-top">
        <Button variant="quiet" onClick={() => goBack('papers')}>
          <Icon name="back" size={14} /> Papers
        </Button>
        <span className="grow" />
        <span>
          {queue ? `${todo.length} paper${todo.length === 1 ? '' : 's'} without a PDF` : ''}
        </span>
      </header>

      <h1>Get missing PDFs</h1>

      <div className="get-pdfs-card">
        <h2>1. Free copies</h2>
        <p className="get-pdfs-note">
          Strata looks for free, legal copies (Unpaywall, OpenAlex, Semantic Scholar, arXiv,
          including preprints with the same title) and attaches them.
        </p>
        {free?.running ? (
          <div className="get-pdfs-progress">
            <progress
              value={free.done}
              max={Math.max(1, free.total)}
              aria-label="Search progress"
            />
            <span>
              {free.done} of {free.total} checked, {free.found} found
              {free.current ? ` · ${free.current}` : ''}
            </span>
            <Button variant="quiet" onClick={() => void api().stopFree()}>
              Stop
            </Button>
          </div>
        ) : (
          <div className="get-pdfs-row">
            <Button variant="primary" disabled={!todo.length} onClick={() => void findFree()}>
              Find free PDFs
            </Button>
            {free && (
              <span className="get-pdfs-note">
                Found {free.found} of {free.done} checked.
                {free.stopped && ` Stopped: ${free.stopped.message}.`}
              </span>
            )}
            {free?.stopped?.kind === 'needs-email' && (
              <Button variant="quiet" onClick={() => navigate('settings')}>
                Open Settings
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="get-pdfs-card">
        <h2>2. The rest, with your university login</h2>
        <p className="get-pdfs-note">
          Fastest: go through them in Strata. Each paper opens in Strata's browser; sign in once,
          click <b>Get PDF</b>, and the next paper opens.
        </p>
        <div className="get-pdfs-row">
          <Button variant="primary" disabled={!current} onClick={() => setBrowsing(true)}>
            Go through them in Strata
          </Button>
        </div>
        <h3>Or use your own browser</h3>
        <p className="get-pdfs-note">
          Open a paper, sign in with your university login, and save the PDF. Strata watches{' '}
          <code>{watch?.folder || 'your Downloads folder'}</code>, works out which paper it is and
          attaches it. Strata never signs in or downloads from publishers for you.
        </p>
        <div className="get-pdfs-row">
          <Button onClick={() => void toggleWatch()}>
            {watch?.watching ? 'Stop watching' : 'Start watching Downloads'}
          </Button>
          <Button variant="quiet" onClick={async () => setWatch(await api().chooseFolder())}>
            Change folder
          </Button>
          {watch?.watching && <span className="get-pdfs-live">Watching for new PDFs…</span>}
        </div>
        {watch?.problem && <p className="get-pdfs-problem">{watch.problem}</p>}

        {unmatched.map((u) => (
          <Unmatched key={u.token} item={u} papers={todo} onAssign={assign} />
        ))}

        {current ? (
          <div className="get-pdfs-current">
            <span className="get-pdfs-label">Next</span>
            <strong>{current.title}</strong>
            <span className="get-pdfs-note">
              {[current.year, current.why].filter(Boolean).join(' · ')}
            </span>
            <div className="get-pdfs-row">
              <Button onClick={() => void open(current)}>Open in my browser</Button>
              <Button variant="quiet" onClick={() => skip(current.id)}>
                Skip for now
              </Button>
            </div>
          </div>
        ) : (
          queue && (
            <p className="get-pdfs-done">
              {!todo.length
                ? 'Every paper has a PDF. '
                : todo.some((p) => p.page)
                  ? 'You skipped the rest. '
                  : 'The papers left have no DOI or link to open. Drop their PDFs onto the window instead. '}
              {skipped.size > 0 && (
                <Button variant="quiet" onClick={() => setSkipped(new Set())}>
                  Show skipped again
                </Button>
              )}
            </p>
          )
        )}

        {rest.length > 0 && (
          <ol className="get-pdfs-list">
            {rest.map((p) => (
              <li key={p.id}>
                <span>
                  {p.title}
                  {p.why && <span className="get-pdfs-why"> · {p.why}</span>}
                  {skipped.has(p.id) && <span className="get-pdfs-why"> · skipped</span>}
                </span>
                {p.page ? (
                  <Button variant="quiet" onClick={() => void open(p)}>
                    Open
                  </Button>
                ) : (
                  <span className="get-pdfs-why">no link</span>
                )}
              </li>
            ))}
          </ol>
        )}

        {!!watch?.attached.length && (
          <>
            <h3>Attached this session</h3>
            <ul className="get-pdfs-list">
              {watch.attached.map((a) => (
                <li key={a.paperId}>
                  <span>
                    {a.title}{' '}
                    <span className="get-pdfs-why">
                      · from {a.fileName}, matched by {a.by}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}

function Unmatched({
  item,
  papers,
  onAssign,
}: {
  item: WatchState['unmatched'][number]
  papers: MissingPdf[]
  onAssign: (token: string, paperId: string | null) => Promise<void>
}) {
  const [choice, setChoice] = useState(item.guess ?? papers[0]?.id ?? '')
  return (
    <div className="get-pdfs-ask" role="alert">
      <span>
        Which paper is <code>{item.fileName}</code>?
      </span>
      <select value={choice} onChange={(e) => setChoice(e.target.value)} aria-label="Paper">
        {papers.map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}
          </option>
        ))}
      </select>
      <Button
        variant="primary"
        disabled={!choice}
        onClick={() => void onAssign(item.token, choice)}
      >
        Attach
      </Button>
      <Button variant="quiet" onClick={() => void onAssign(item.token, null)}>
        Not a paper
      </Button>
    </div>
  )
}
