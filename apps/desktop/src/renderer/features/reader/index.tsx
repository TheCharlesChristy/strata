import { useEffect, useRef, useState } from 'react'
import { Button, EmptyState, Icon } from '@strata/ui'
import { nid } from '@strata/core'
import { useCommands } from '../../commands/registry'
import { Slot } from '../../registries/slots'
import { goBack, navigate } from '../../shell/router'
import type { RouteDef } from '../../shell/routes'
import { SidePanel } from '../../shell/SidePanel'
import { useGraph } from '../../stores/graph'
import { openPaper, selectNodes, useSelection } from '../../stores/selection'
import { PdfViewer } from './pdf/PdfViewer'
import { addTab, closeTab, neighbour, useTabs } from './tabs'
import './reader.css'

type Body = { pdf: Uint8Array } | { url: string } | 'none' | 'failed' | null

/** What a paper opens as: its attached PDF, else its web page, else nothing to show. */
function PaperBody({ paperId }: { paperId: string }) {
  const [body, setBody] = useState<Body>(null)
  const [saved, setSaved] = useState(0)
  useEffect(() => {
    let stale = false
    setBody(null)
    void (async () => {
      try {
        const pdf = await window.strata.reader.pdf(paperId)
        const paper = pdf ? null : await window.strata.papers.get(paperId)
        const url = paper?.url ?? (paper?.doi ? `https://doi.org/${paper.doi}` : undefined)
        if (!stale) setBody(pdf ? { pdf } : url ? { url } : 'none')
      } catch {
        if (!stale) setBody('failed')
      }
    })()
    return () => void (stale = true)
  }, [paperId, saved])

  if (body === null) return <p className="reader-status">Opening…</p>
  if (body === 'failed')
    return (
      <EmptyState
        title="Could not open this paper"
        action={<Button onClick={() => setSaved((n) => n + 1)}>Retry</Button>}
      >
        The file may be missing or unreadable. Check the attachment, then try again.
      </EmptyState>
    )
  if (body === 'none')
    return (
      <EmptyState title="No PDF or link for this paper">
        Attach a PDF or add a DOI or URL to the paper, then open it again.
      </EmptyState>
    )
  if ('url' in body)
    return (
      <Slot
        name="reader.webview"
        paperId={paperId}
        url={body.url}
        onSaved={() => setSaved((n) => n + 1)}
      />
    )
  return <PdfViewer paperId={paperId} data={body.pdf} />
}

function ReaderRoute() {
  const { paperId } = useSelection()
  const tabs = useTabs()
  const graph = useGraph()
  const title = (id: string) => graph.nodes.find((n) => n.id === nid.paper(id))?.label ?? id

  useEffect(() => void (paperId && addTab(paperId)), [paperId])

  const close = (id: string) => {
    const next = closeTab(id)
    if (id === paperId) openPaper(next)
  }
  const showInGraph = () => {
    if (!paperId) return
    selectNodes([nid.paper(paperId)])
    navigate('graph')
  }
  const cycle = (by: number) => paperId && openPaper(neighbour(paperId, by))

  // Registered once; the ref keeps the commands pointing at the current paper.
  const latest = useRef({ showInGraph, close, cycle, paperId })
  latest.current = { showInGraph, close, cycle, paperId }
  useCommands([
    {
      id: 'reader.show-in-graph',
      title: 'Reader: Show paper on the map',
      shortcut: 'Mod+Shift+G',
      run: () => latest.current.showInGraph(),
    },
    {
      id: 'reader.close-tab',
      title: 'Reader: Close tab',
      shortcut: 'Mod+W',
      run: () => latest.current.paperId && latest.current.close(latest.current.paperId),
    },
    {
      id: 'reader.next-tab',
      title: 'Reader: Next tab',
      shortcut: 'Mod+PageDown',
      run: () => latest.current.cycle(1),
    },
    {
      id: 'reader.prev-tab',
      title: 'Reader: Previous tab',
      shortcut: 'Mod+PageUp',
      run: () => latest.current.cycle(-1),
    },
  ])

  // Esc first clears a text selection, then goes back to where you came from. Fields and dialogs keep their own Esc.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      const target = e.target instanceof Element ? e.target : null
      if (target?.closest('input, textarea, select, [contenteditable], dialog, [role="dialog"]'))
        return
      const sel = window.getSelection()
      if (sel && !sel.isCollapsed) sel.removeAllRanges()
      else goBack('papers')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!paperId)
    return (
      <section className="route">
        <EmptyState
          title="No paper open"
          action={<Button onClick={() => navigate('papers')}>Go to papers</Button>}
        >
          Open a paper from the papers list or the map to read it and highlight evidence for your
          claims.
        </EmptyState>
      </section>
    )

  return (
    <section className="reader">
      <div className="reader-tabs" role="tablist" aria-label="Open papers">
        <Button
          variant="quiet"
          className="reader-back"
          onClick={() => goBack('papers')}
          title="Esc"
        >
          <Icon name="back" size={14} /> Back
        </Button>
        {tabs.map((id) => (
          <div key={id} className="reader-tab" aria-selected={id === paperId} role="tab">
            <button className="reader-tab-title" onClick={() => openPaper(id)} title={title(id)}>
              {title(id)}
            </button>
            <button
              className="reader-tab-close"
              onClick={() => close(id)}
              aria-label={`Close ${title(id)}`}
            >
              ×
            </button>
          </div>
        ))}
        <span className="spacer" />
        <Button variant="quiet" onClick={showInGraph} title="Ctrl+Shift+G">
          Show on map
        </Button>
      </div>
      <div className="reader-body">
        <PaperBody key={paperId} paperId={paperId} />
      </div>
      <SidePanel>
        <Slot name="reader.panel" paperId={paperId} />
      </SidePanel>
    </section>
  )
}

export const route: RouteDef = {
  id: 'reader',
  label: 'Reader',
  icon: 'reader',
  component: ReaderRoute,
  order: 40,
  parent: 'papers',
}
