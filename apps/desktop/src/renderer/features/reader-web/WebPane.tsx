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
export function WebPane({ paperId, url, onSaved }: SlotProps['reader.webview']) {
  const slot = useRef<HTMLDivElement>(null)
  const sent = useRef<WebBounds | null>(null)
  const [web, setWeb] = useState<WebState | null>(null)
  const [dismissed, setDismissed] = useState<string | null>(null)
  const covered = useRef(false)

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
    void api().show(url, sent.current)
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
      void api().state().then(setWeb)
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

  const savePdf = useCallback(async () => {
    toast('Saving PDF…')
    const r = await api().savePdf(paperId)
    toast(r.ok ? `Saved ${r.path}` : r.reason)
    if (r.ok) onSaved()
  }, [paperId, onSaved])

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
      title: 'Save PDF to library',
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
        <Button
          variant="primary"
          onClick={() => void savePdf()}
          disabled={!web?.hasPdf}
          title="Save PDF to library (Ctrl+Shift+S)"
        >
          Save PDF to library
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
