import { memo, useEffect, useRef, useState } from 'react'
import type { Highlight } from '@strata/core'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { TextLayer } from 'pdfjs-dist'
import { MEANING } from '../meaning'
import type { PageSize } from './layout'

export interface PageHit {
  item: number
  active: boolean
}

interface Props {
  doc: PDFDocumentProxy
  num: number
  size: PageSize
  scale: number
  highlights: Highlight[]
  hits: PageHit[]
  /** Text item to scroll into view once the text layer is ready. */
  focus: number | null
  onFocused(): void
}

/** One rendered page: canvas, selectable text layer, find marks and highlights. */
export const PdfPage = memo(function PdfPage({
  doc,
  num,
  size,
  scale,
  highlights,
  hits,
  focus,
  onFocused,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const layer = useRef<TextLayer | null>(null)
  const [rendered, setRendered] = useState(0)

  useEffect(() => {
    let task: RenderTask | undefined
    let textLayer: TextLayer | undefined
    let cancelled = false
    void (async () => {
      const page = await doc.getPage(num)
      const viewport = page.getViewport({ scale })
      const ratio = window.devicePixelRatio || 1
      const el = canvas.current
      const box = text.current
      if (cancelled || !el || !box) return
      el.width = Math.floor(viewport.width * ratio)
      el.height = Math.floor(viewport.height * ratio)
      task = page.render({ canvas: el, viewport, transform: [ratio, 0, 0, ratio, 0, 0] })
      box.replaceChildren()
      textLayer = new TextLayer({
        textContentSource: page.streamTextContent(),
        container: box,
        viewport,
      })
      await Promise.all([task.promise, textLayer.render()])
      layer.current = textLayer
      if (!cancelled) setRendered((n) => n + 1)
    })().catch(() => {}) // cancelled renders reject; nothing to report
    return () => {
      cancelled = true
      layer.current = null
      task?.cancel()
      textLayer?.cancel()
    }
  }, [doc, num, scale])

  useEffect(() => {
    const divs = layer.current?.textDivs ?? []
    divs.forEach((d) => d.classList.remove('find-hit', 'find-active'))
    hits.forEach((h) => {
      divs[h.item]?.classList.add('find-hit')
      if (h.active) divs[h.item]?.classList.add('find-active')
    })
    if (focus !== null && divs[focus]) {
      divs[focus].scrollIntoView({ block: 'center' })
      onFocused()
    }
  }, [hits, focus, rendered, onFocused])

  return (
    <div
      className="pdf-page"
      data-page={num}
      style={{
        width: size.w * scale,
        height: size.h * scale,
        ['--total-scale-factor' as string]: scale,
      }}
    >
      <canvas ref={canvas} style={{ width: '100%', height: '100%' }} />
      <div className="pdf-highlights" aria-hidden="true">
        {highlights.flatMap((h) =>
          h.rects.map((r, i) => (
            <span
              key={`${h.id}-${i}`}
              style={{
                left: `${r.x * 100}%`,
                top: `${r.y * 100}%`,
                width: `${r.w * 100}%`,
                height: `${r.h * 100}%`,
                background: MEANING[h.meaning].colour,
              }}
            />
          )),
        )}
      </div>
      <div className="textLayer" ref={text} />
    </div>
  )
})
