import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@strata/ui'
import type { ReaderWebApi, WebBounds, WebState } from '@shared/api/readerWeb'
import { useCommands, type Command } from '../../commands/registry'
import type { SlotProps } from '../../registries/slots'
import { toast } from '../../toasts/toasts'

const POLL_MS = 250
const api = () => window.strata.readerWeb

const sameBounds = (a: WebBounds | null, b: WebBounds) =>
  !!a && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height

const control = (action: Parameters<ReaderWebApi['control']>[0]) => () => void api().control(action)

/** The built-in browser: a toolbar plus a placeholder the main process fills with a native view. */
export function WebPane({ paperId, url, onSaved, autoSave }: SlotProps['reader.webview']) {
  const slot = useRef<HTMLDivElement>(null)
  const sent = useRef<WebBounds | null>(null)
  const [web, setWeb] = useState<WebState | null>(null)
  const [dismissed, setDismissed] = useState<string | null>(null)
  const covered = useRef(false)
  /** The page `web` describes: null until the first state of the current `url` arrives. */
  const webFor = useRef<string | null>(null)

  const measure = useCallback((): WebBounds => {
    const r = slot.current!.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  }, [])

  /** Keeps the native view over the placeholder; cheap to call often. */
  const sync = useCallback(() => {
    const b = measure()
    if (sameBounds(sent.current, b)) return
    sent.current = b
    void api().setBounds(b)
  }, [measure])

  useEffect(() => {
    sent.current = measure()
    setWeb(null) // never act on the previous page's state
    webFor.current = null
    let shown = false
    void api()
      .show(url, sent.current)
      .then(() => (shown = true))
    const observer = new ResizeObserver(sync)
    observer.observe(slot.current!)
    window.addEventListener('resize', sync)
    // Position can change without a resize (side panel opening), so poll alongside the state.
    // The native view paints above the DOM, so step aside while a dialog (e.g. the palette) is open.
    const timer = setInterval(() => {
      const dialog = !!document.querySelector('[role="dialog"]')
      if (dialog !== covered.current) {
        covered.current = dialog
        if (dialog) void api().hide()
        else void api().show(url, measure())
      }
      sync()
      if (shown)
        void api()
          .state()
          .then((st) => {
            webFor.current = url
            setWeb(st)
          })
    }, POLL_MS)
    return () => {
      clearInterval(timer)
      observer.disconnect()
      window.removeEventListener('resize', sync)
      sent.current = null
      covered.current = false
      void api().hide()
    }
  }, [url, measure, sync])

  const saving = useRef(false)
  const savePdf = useCallback(async () => {
    if (saving.current) return
    saving.current = true
    toast('Saving PDF…')
    try {
      const r = await api().savePdf(paperId)
      toast(r.ok ? `Saved ${r.path}` : r.reason)
      if (r.ok) onSaved()
    } finally {
      saving.current = false
    }
  }, [paperId, onSaved])

  // With autoSave, a PDF the page delivers (a click on its PDF button) is stored at once, once per paper.
  const autoSaved = useRef<string | null>(null)
  useEffect(() => {
    if (!autoSave || !web?.hasPdf || web.loading || webFor.current !== url) return
    if (autoSaved.current === paperId) return
    autoSaved.current = paperId
    void savePdf()
  }, [autoSave, web, url, paperId, savePdf])

  const commands: Command[] = [
    {
      id: 'reader-web.back',
      title: 'Browser: back',
      shortcut: 'Alt+ArrowLeft',
      run: control('back'),
    },
    {
      id: 'reader-web.forward',
      title: 'Browser: forward',
      shortcut: 'Alt+ArrowRight',
      run: control('forward'),
    },
    {
      id: 'reader-web.reload',
      title: 'Browser: reload',
      shortcut: 'Mod+R',
      run: control('reload'),
    },
    {
      id: 'reader-web.save-pdf',
      title: 'Save PDF to project',
      shortcut: 'Mod+Shift+S',
      run: () => void savePdf(),
    },
  ]
  useCommands(commands)

  const popup = web?.popup && web.popup !== dismissed ? web.popup : null
  const loading = web?.loading
  return (
    <div className="webpane">
      <div className="webpane-bar" role="toolbar" aria-label="Browser">
        <Button
          onClick={control('back')}
          disabled={!web?.canGoBack}
          aria-label="Back"
          title="Back (Alt+Left)"
        >
          ←
        </Button>
        <Button
          onClick={control('forward')}
          disabled={!web?.canGoForward}
          aria-label="Forward"
          title="Forward (Alt+Right)"
        >
          →
        </Button>
        <Button
          onClick={control(loading ? 'stop' : 'reload')}
          aria-label={loading ? 'Stop' : 'Reload'}
          title={loading ? 'Stop' : 'Reload (Ctrl+R)'}
        >
          {loading ? '✕' : '↻'}
        </Button>
        <output className="webpane-address" title={web?.title}>
          {web?.url || url}
        </output>
        <Button
          onClick={() => void api().openExternal(web?.url || url)}
          title="Open in system browser"
        >
          Open externally
        </Button>
        {web?.pdfLink && !web.hasPdf && (
          <Button
            variant="primary"
            onClick={() => void api().openPdfLink()}
            title="Open this page's own PDF link"
          >
            Get PDF
          </Button>
        )}
        <Button
          variant={web?.pdfLink && !web.hasPdf ? 'ghost' : 'primary'}
          onClick={() => void savePdf()}
          disabled={!web?.hasPdf}
          title="Save PDF to project (Ctrl+Shift+S)"
        >
          Save PDF to project
        </Button>
      </div>
      {popup && (
        <div className="webpane-popup" role="status">
          <span>This page tried to open a new window: {popup}</span>
          <Button
            onClick={() => {
              void api().openExternal(popup)
              setDismissed(popup)
            }}
          >
            Open in browser
          </Button>
          <Button onClick={() => setDismissed(popup)}>Dismiss</Button>
        </div>
      )}
      <div className="webpane-slot" ref={slot} />
    </div>
  )
}
