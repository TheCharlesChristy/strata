import { nid } from '@strata/core'
import { registerSlot, type SlotProps } from '../../registries/slots'
import { useGraph } from '../../stores/graph'
import { pdfjs } from '../reader/pdf/pdfjs'
import { loadPosition } from '../reader/position'
import { MiniPlayer, ReadAloud } from './ReadAloud'
import { pdfProse } from './text'
import './read-aloud.css'

/** The paper's PDF from the page the reader is on, else its title and abstract. */
async function paperText(paperId: string): Promise<string> {
  const pdf = await window.strata.reader.pdf(paperId)
  if (!pdf) {
    const p = await window.strata.papers.get(paperId)
    return p ? [p.title, p.abstract].filter(Boolean).join('. ') : ''
  }
  const task = pdfjs.getDocument({ data: pdf })
  try {
    const doc = await task.promise
    const pages: string[][] = []
    for (let n = Math.min(loadPosition(paperId).page, doc.numPages); n <= doc.numPages; n++) {
      const content = await (await doc.getPage(n)).getTextContent()
      pages.push(content.items.flatMap((i) => ('str' in i ? [i.str] : [])))
    }
    return pdfProse(pages)
  } finally {
    void task.destroy()
  }
}

function ReaderListen({ paperId }: SlotProps['reader.panel']) {
  const title = useGraph().nodes.find((n) => n.id === nid.paper(paperId))?.label ?? 'Paper'
  return (
    <section className="gp-section">
      <h3>Listen</h3>
      <ReadAloud
        owner={`reader:${paperId}`}
        title={title}
        label="Read from this page"
        getText={() => paperText(paperId)}
      />
      <small className="ra-note">Read on this computer by Kokoro; nothing is sent anywhere.</small>
    </section>
  )
}

function TriageListen({ paperId, title, text }: SlotProps['triage.card']) {
  return (
    <ReadAloud
      owner={`triage:${paperId}`}
      title={title}
      getText={async () => text}
      hotkey="l"
      stopOnLeave
    />
  )
}

registerSlot('reader.panel', 'read-aloud', ReaderListen)
registerSlot('triage.card', 'read-aloud', TriageListen)
registerSlot('app.overlay', 'read-aloud', MiniPlayer)
