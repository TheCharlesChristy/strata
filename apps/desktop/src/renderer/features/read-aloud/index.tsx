import { useMemo } from 'react'
import { nid } from '@strata/core'
import { registerSlot, type SlotProps } from '../../registries/slots'
import { useGraph } from '../../stores/graph'
import { showPage } from '../reader/follow'
import { pdfjs } from '../reader/pdf/pdfjs'
import { loadPosition } from '../reader/position'
import { MiniPlayer, ReadAloud, type Follow } from './ReadAloud'
import { pdfParts, textParts, type Part } from './text'
import './read-aloud.css'

/** The paper's PDF from the page the reader is on, else its title and abstract. */
async function paperParts(paperId: string): Promise<Part[]> {
  const pdf = await window.strata.reader.pdf(paperId)
  if (!pdf) {
    const p = await window.strata.papers.get(paperId)
    return p ? textParts([p.title, p.abstract].filter(Boolean).join('. ')) : []
  }
  const task = pdfjs.getDocument({ data: pdf })
  try {
    const doc = await task.promise
    const from = Math.min(loadPosition(paperId).page, doc.numPages)
    const pages: string[][] = []
    for (let n = from; n <= doc.numPages; n++) {
      const content = await (await doc.getPage(n)).getTextContent()
      pages.push(content.items.flatMap((i) => ('str' in i ? [i.str] : [])))
    }
    return pdfParts(pages, from)
  } finally {
    void task.destroy()
  }
}

function ReaderListen({ paperId }: SlotProps['reader.panel']) {
  const title = useGraph().nodes.find((n) => n.id === nid.paper(paperId))?.label ?? 'Paper'
  const follow = useMemo<Follow>(
    () => ({
      root: () => document.querySelector('.pdf-scroll'),
      page: (page) => showPage.set({ paperId, page }),
    }),
    [paperId],
  )
  return (
    <section className="gp-section">
      <h3>Listen</h3>
      <ReadAloud
        owner={`reader:${paperId}`}
        title={title}
        label="Listen from this page"
        getParts={() => paperParts(paperId)}
        follow={follow}
      />
      <small className="ra-note">
        Read on this computer by Kokoro, an open voice model; nothing is sent anywhere.
      </small>
    </section>
  )
}

const CARD: Follow = { root: () => document.querySelector('.triage-card') }

function TriageListen({ paperId, title, text }: SlotProps['triage.card']) {
  return (
    <ReadAloud
      owner={`triage:${paperId}`}
      title={title}
      getParts={async () => textParts(text)}
      hotkey="l"
      stopOnLeave
      follow={CARD}
    />
  )
}

registerSlot('reader.panel', 'read-aloud', ReaderListen)
registerSlot('triage.card', 'read-aloud', TriageListen)
registerSlot('app.overlay', 'read-aloud', MiniPlayer)
