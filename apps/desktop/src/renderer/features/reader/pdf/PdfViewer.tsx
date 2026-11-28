import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Highlight } from '@strata/core'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useCommands } from '../../../commands/registry'
import { mutate } from '../../../lib/mutate'
import { useStore } from '../../../lib/store'
import { useRevision } from '../../../lib/vault'
import { showPage } from '../follow'
import { MEANING } from '../meaning'
import { loadPosition, savePosition } from '../position'
import { readSelection, type PdfSelection } from '../selection/readSelection'
import { SelectionToolbar } from '../selection/SelectionToolbar'
import { findHits, pageTexts, type Hit } from './find'
import { currentPage, layoutPages, PAD, scrollOffset, visibleRange, type PageSize } from './layout'
import { PdfPage, type PageHit } from './PdfPage'
import { pdfjs } from './pdfjs'

const ZOOM_STEP = 1.15
const clampScale = (s: number) => Math.min(4, Math.max(0.4, s))
const OVERSCAN = 1500

interface Loaded {
  doc: PDFDocumentProxy
  sizes: PageSize[]
}

/** The PDF of one paper: virtualised pages, zoom, find, highlights and the selection toolbar. */
export function PdfViewer({ paperId, data }: { paperId: string; data: Uint8Array }) {
  const scroller = useRef<HTMLDivElement>(null)
  const saved = useMemo(() => loadPosition(paperId), [paperId])
  const anchor = useRef<{ page: number; fraction: number } | null>({
    page: saved.page,
    fraction: saved.fraction,
  })
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [scale, setScaleState] = useState<number | null>(saved.scale)
  const [view, setView] = useState({ top: 0, height: 600 })
  const [highlights, setHighlights] = useState<Highlight[]>([])
  const [selection, setSelection] = useState<PdfSelection | null>(null)
  const [popover, setPopover] = useState<{ h: Highlight; x: number; y: number } | null>(null)
  const revision = useRevision()

  useEffect(() => {
    const task = pdfjs.getDocument({ data: data.slice() })
    task.promise
      .then(async (doc) => {
        const sizes = await Promise.all(
          Array.from({ length: doc.numPages }, async (_, i) => {
            const v = (await doc.getPage(i + 1)).getViewport({ scale: 1 })
            return { w: v.width, h: v.height }
          }),
        )
        setLoaded({ doc, sizes })
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
    return () => void task.destroy()
  }, [data])

  useEffect(() => {
    let stale = false
    void window.strata.highlights.list(paperId).then((h) => !stale && setHighlights(h))
    return () => void (stale = true)
  }, [paperId, revision])

  const layout = useMemo(
    () => (loaded ? layoutPages(loaded.sizes, scale ?? 1) : null),
    [loaded, scale],
  )

  const syncView = useCallback(() => {
    const el = scroller.current
    if (el) setView({ top: el.scrollTop, height: el.clientHeight })
  }, [])

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const ro = new ResizeObserver(syncView)
    ro.observe(el)
    return () => ro.disconnect()
  }, [loaded, syncView])

  // First open: fit the page width unless a zoom level was remembered.
  useEffect(() => {
    const el = scroller.current
    if (loaded && scale === null && el)
      setScaleState(clampScale((el.clientWidth - 2 * PAD - 16) / loaded.sizes[0]!.w))
  }, [loaded, scale])

  // Put the remembered position (or the position before a zoom) back after layout changes.
  useLayoutEffect(() => {
    const el = scroller.current
    if (!layout || scale === null || !el || !anchor.current) return
    el.scrollTop = scrollOffset(layout, anchor.current.page, anchor.current.fraction)
    anchor.current = null
    syncView()
  }, [layout, scale, syncView])

  const page = layout ? currentPage(layout, view.top, view.height) : 1
  const [first, last] = layout ? visibleRange(layout, view.top, view.height, OVERSCAN) : [0, -1]

  const currentAnchor = () => {
    const el = scroller.current
    if (!layout || !el) return null
    const p = currentPage(layout, el.scrollTop, 0)
    return {
      page: p,
      fraction: Math.max(0, (el.scrollTop + PAD - layout.tops[p - 1]!) / layout.heights[p - 1]!),
    }
  }

  const saveTimer = useRef<number>(undefined)
  useEffect(() => {
    if (!layout || scale === null || anchor.current) return
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => {
      const a = currentAnchor()
      if (a) savePosition(paperId, { ...a, scale })
    }, 300)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-save whenever the view moves
  }, [view.top, scale])

  const goTo = useCallback(
    (n: number) => {
      const el = scroller.current
      if (layout && el)
        el.scrollTop = scrollOffset(layout, Math.min(Math.max(n, 1), layout.tops.length))
    },
    [layout],
  )

  const zoom = (factor: number | 'fit') => {
    const el = scroller.current
    if (!loaded || !el) return
    anchor.current = currentAnchor()
    setScaleState(
      clampScale(
        factor === 'fit'
          ? (el.clientWidth - 2 * PAD - 16) / loaded.sizes[0]!.w
          : (scale ?? 1) * factor,
      ),
    )
  }

  // Find
  const [findOpen, setFindOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<Hit[]>([])
  const [active, setActive] = useState(0)
  const [focus, setFocus] = useState<Hit | null>(null)
  const texts = useRef<Promise<string[][]>>(undefined)
  const findInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!loaded) return
    const timer = window.setTimeout(() => {
      texts.current ??= pageTexts(loaded.doc)
      void texts.current.then((t) => {
        setHits(findHits(t, query))
        setActive(0)
      })
    }, 150)
    return () => window.clearTimeout(timer)
  }, [loaded, query])

  const activeHit = findOpen ? hits[active] : undefined
  useEffect(() => {
    if (!activeHit) return setFocus(null)
    setFocus(activeHit)
    if (layout && (activeHit.page - 1 < first || activeHit.page - 1 > last)) goTo(activeHit.page)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new active hit moves the view
  }, [activeHit, layout])

  // Another feature (read aloud) asks for a page of this paper: scroll there if it is off screen.
  const wanted = useStore(showPage)
  useEffect(() => {
    if (!layout || wanted?.paperId !== paperId) return
    if (wanted.page - 1 < first || wanted.page - 1 > last) goTo(wanted.page)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new request moves the view
  }, [wanted, layout])

  const step = (by: number) => hits.length && setActive((a) => (a + by + hits.length) % hits.length)
  const openFind = () => {
    setFindOpen(true)
    findInput.current?.focus()
    findInput.current?.select()
  }
  const closeFind = () => setFindOpen(false)
  useEffect(() => void (findOpen && findInput.current?.focus()), [findOpen])

  // Commands are registered once, so they call through a ref to see the latest state.
  const latest = useRef({ openFind, zoom })
  latest.current = { openFind, zoom }
  useCommands([
    {
      id: 'reader.find',
      title: 'Reader: Find in paper',
      shortcut: 'Mod+F',
      run: () => latest.current.openFind(),
    },
    {
      id: 'reader.zoom-in',
      title: 'Reader: Zoom in',
      shortcut: 'Mod+=',
      run: () => latest.current.zoom(ZOOM_STEP),
    },
    {
      id: 'reader.zoom-out',
      title: 'Reader: Zoom out',
      shortcut: 'Mod+-',
      run: () => latest.current.zoom(1 / ZOOM_STEP),
    },
    {
      id: 'reader.zoom-fit',
      title: 'Reader: Fit page width',
      shortcut: 'Mod+0',
      run: () => latest.current.zoom('fit'),
    },
  ])

  // j/k and arrows scroll, Left/Right and PageUp/PageDown change page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (t instanceof HTMLElement && (t.tagName === 'INPUT' || t.isContentEditable)) return
      const el = scroller.current
      if (!el) return
      const lines: Record<string, number> = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 }
      const pages: Record<string, number> = {
        ArrowRight: 1,
        PageDown: 1,
        ArrowLeft: -1,
        PageUp: -1,
      }
      if (e.key in lines) el.scrollTop += lines[e.key]! * 80
      else if (e.key in pages) goTo(page + pages[e.key]!)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [goTo, page])

  const hitsByPage = useMemo(() => {
    const by = new Map<number, PageHit[]>()
    hits.forEach((h, i) =>
      by.set(h.page, [
        ...(by.get(h.page) ?? []),
        { item: h.item, active: findOpen && i === active },
      ]),
    )
    return findOpen ? by : new Map<number, PageHit[]>()
  }, [hits, active, findOpen])
  const highlightsByPage = useMemo(() => {
    const by = new Map<number, Highlight[]>()
    highlights.forEach((h) => by.set(h.page, [...(by.get(h.page) ?? []), h]))
    return by
  }, [highlights])
  const clearFocus = useCallback(() => setFocus(null), [])

  const onMouseUp = () => {
    const el = scroller.current
    const next = el ? readSelection(el) : null
    setPopover(null)
    if (next) return setSelection(next)
    setSelection(null)
  }
  const onClick = (e: React.MouseEvent) => {
    if (!window.getSelection()?.isCollapsed) return
    const pageEl = (e.target as HTMLElement).closest<HTMLElement>('.pdf-page')
    if (!pageEl) return
    const box = pageEl.getBoundingClientRect()
    const x = (e.clientX - box.left) / box.width
    const y = (e.clientY - box.top) / box.height
    const h = highlightsByPage
      .get(Number(pageEl.dataset['page']))
      ?.find((c) => c.rects.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h))
    if (h) setPopover({ h, x: e.clientX, y: e.clientY })
  }

  if (error) return <p className="reader-error">This PDF could not be opened: {error}</p>
  if (!loaded || !layout) return <p className="reader-status">Opening PDF…</p>

  return (
    <div className="pdf-viewer">
      <div className="pdf-bar">
        <label>
          Page{' '}
          <input
            key={page}
            className="page-input"
            defaultValue={page}
            aria-label="Page number"
            onKeyDown={(e) => e.key === 'Enter' && goTo(Number(e.currentTarget.value) || 1)}
            onBlur={(e) => (e.currentTarget.value = String(page))}
          />{' '}
          / {loaded.doc.numPages}
        </label>
        <span className="spacer" />
        <button onClick={() => zoom(1 / ZOOM_STEP)} aria-label="Zoom out" title="Zoom out (Ctrl+-)">
          −
        </button>
        <button onClick={() => zoom('fit')} title="Fit width (Ctrl+0)">
          {Math.round((scale ?? 1) * 100)}%
        </button>
        <button onClick={() => zoom(ZOOM_STEP)} aria-label="Zoom in" title="Zoom in (Ctrl+=)">
          +
        </button>
        <button onClick={openFind} title="Find (Ctrl+F)">
          Find
        </button>
      </div>
      {findOpen && (
        <div
          className="find-bar"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              closeFind()
            } else if (e.key === 'Enter') step(e.shiftKey ? -1 : 1)
          }}
        >
          <input
            ref={findInput}
            value={query}
            placeholder="Find in paper"
            aria-label="Find in paper"
            onChange={(e) => setQuery(e.target.value)}
          />
          <span>
            {query.trim() ? (hits.length ? `${active + 1} / ${hits.length}` : 'No matches') : ''}
          </span>
          <button onClick={() => step(-1)} aria-label="Previous match">
            ↑
          </button>
          <button onClick={() => step(1)} aria-label="Next match">
            ↓
          </button>
          <button onClick={closeFind} aria-label="Close find">
            ×
          </button>
        </div>
      )}
      <div
        className="pdf-scroll"
        ref={scroller}
        tabIndex={0}
        onScroll={syncView}
        onMouseUp={onMouseUp}
        onClick={onClick}
      >
        <div
          className="pdf-pages"
          style={{
            height: layout.total,
            minWidth: Math.max(...loaded.sizes.map((s) => s.w)) * (scale ?? 1) + 2 * PAD,
          }}
        >
          {Array.from({ length: Math.max(0, last - first + 1) }, (_, k) => {
            const i = first + k
            return (
              <div key={i} className="pdf-slot" style={{ top: layout.tops[i] }}>
                <PdfPage
                  doc={loaded.doc}
                  num={i + 1}
                  size={loaded.sizes[i]!}
                  scale={scale ?? 1}
                  highlights={highlightsByPage.get(i + 1) ?? []}
                  hits={hitsByPage.get(i + 1) ?? []}
                  focus={focus?.page === i + 1 ? focus.item : null}
                  onFocused={clearFocus}
                />
              </div>
            )
          })}
        </div>
      </div>
      {selection && (
        <SelectionToolbar
          key={`${selection.page}:${selection.text}`}
          paperId={paperId}
          selection={selection}
          onClose={() => setSelection(null)}
        />
      )}
      {popover && (
        <div
          className="hl-popover"
          style={{ left: popover.x, top: popover.y + 12 }}
          onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), setPopover(null))}
        >
          <strong
            style={{ borderLeft: `4px solid ${MEANING[popover.h.meaning].colour}`, paddingLeft: 6 }}
          >
            {MEANING[popover.h.meaning].label}
          </strong>
          <p>{popover.h.note || popover.h.text}</p>
          <button
            autoFocus
            onClick={() => {
              const { paperId: p, id } = popover.h
              setPopover(null)
              void mutate('Remove highlight', () => window.strata.highlights.remove(p, id))
            }}
          >
            Remove highlight
          </button>
        </div>
      )}
    </div>
  )
}
