import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Sigma from 'sigma'
import type { GraphNode } from '@strata/core'
import { EmptyState } from '@strata/ui'
import { runCommand } from '../../commands/registry'
import { useStore } from '../../lib/store'
import { useGraph, useColourBy, useGraphStatus, retryGraph } from '../../stores/graph'
import { useManifest } from '../../stores/manifest'
import { openPaper, selectNodes, useSelection } from '../../stores/selection'
import { navigate } from '../../shell/router'
import { carryOver, newScene, syncScene, type Positions } from './engine/scene'
import { startFlow } from './engine/flow'
import { hitTest, NONE_CLUSTER, paint, type Box, type PaintView } from './engine/paint'
import { clusterPapers } from './model/cluster'
import { connectionFor, linkedTo, type Connection } from './model/connect'
import {
  anchorEdgeKinds,
  forLens,
  linksAtRest,
  groupingDimension,
  isAnchor,
  lensKey,
  type LensSpec,
} from './model/lens'
import { nextInDirection } from './model/navigate'
import { colourKeys, NEUTRAL, withAlpha } from './model/palette'
import { EDGE_COLOUR, EDGE_SIZE, KIND_LABEL } from './model/visual'
import { controller, darkTheme, groupBy, setController, showAllLinks, statusFilter } from './state'
import { Legend, ZoomControls } from './ui/chrome'
import { applyConnection } from './ui/connect'
import { EvidencePicker, HoverCard, NodeMenu, type At } from './ui/overlays'

const KIND_RANK = { concept: 0, claim: 1, paper: 2, dimension: 3, value: 4, rq: 5, project: 6 }
const SAVE_DELAY_MS = 600

/** Debounced write of a lens layout; layout is a view concern kept outside the vault. */
const saveTimers = new Map<string, number>()
function saveLayout(projectId: string, key: string, positions: Positions) {
  const slot = `${projectId}|${key}`
  clearTimeout(saveTimers.get(slot))
  saveTimers.set(
    slot,
    window.setTimeout(
      () => void window.strata.graph.saveLayout(projectId, key, positions),
      SAVE_DELAY_MS,
    ),
  )
}

const entityId = (n: GraphNode) => n.id.slice(n.kind.length + 1)
const emptyView: PaintView = {
  byId: new Map(),
  nodes: [],
  edges: [],
  colours: new Map(),
  selected: new Set(),
  related: null,
  hovered: null,
  status: null,
  anchors: new Set(),
  regions: new Map(),
  allLinks: false,
  linksAtRest: false,
  clusters: new Map(),
  paperCount: 0,
  drag: null,
  targets: new Set(),
  linked: new Set(),
  collapsed: false,
}

/** Screen-reader text for the focused node, since the canvas itself is not readable. */
const announce = (n: GraphNode | undefined): string =>
  n
    ? `${n.ghost ? 'Suggested paper' : KIND_LABEL[n.kind]}: ${n.label}${n.status ? `, ${n.status}` : ''}, ${n.degree} connections`
    : ''

/**
 * The graph lens: sigma supplies the camera, pan/zoom and WebGL edges; nodes are drawn by the overlay
 * canvas (paint.ts) because the design needs pills, tags, notes and diamonds. Layout runs in a worker.
 */
export function GraphCanvas({ kind }: { kind: LensSpec['kind'] }) {
  const graph = useGraph()
  const manifest = useManifest()
  const { projectId, nodeIds } = useSelection()
  const colourBy = useColourBy()
  const status = useStore(statusFilter)
  const allLinks = useStore(showAllLinks)
  const grouping = useStore(groupBy) ?? undefined
  // Colours are read from the palette while painting; a theme change only needs a repaint.
  const dark = useStore(darkTheme)
  const loadStatus = useGraphStatus()

  const lens = useMemo<LensSpec>(
    () =>
      kind !== 'dimension'
        ? { kind }
        : {
            kind,
            dimensionId: groupingDimension(
              manifest?.dimensions.filter((d) => d.projectId === projectId) ?? [],
              grouping ?? colourBy,
            ),
          },
    [kind, manifest, projectId, colourBy, grouping],
  )
  const key = lensKey(lens)
  const data = useMemo(() => forLens(graph, lens), [graph, lens])

  const wrap = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const projectIdRef = useRef(projectId)
  projectIdRef.current = projectId
  const overlay = useRef<HTMLCanvasElement>(null)
  const [scene] = useState(newScene)
  const sigma = useRef<Sigma | null>(null)
  const view = useRef<PaintView>(emptyView)
  const boxes = useRef<Box[]>([])
  const [hover, setHover] = useState<{ node: GraphNode; at: At } | null>(null)
  const [menu, setMenu] = useState<{ node: GraphNode; at: At } | null>(null)
  const [pick, setPick] = useState<{
    connection: Connection
    at: At
    names: { paper: string; target: string }
  } | null>(null)

  const derived = useMemo(() => {
    const byId = new Map(data.nodes.map((n) => [n.id, n]))
    const anchors = new Set(data.nodes.filter((n) => isAnchor(n, lens)).map((n) => n.id))
    const selected = new Set(nodeIds)
    let related: Set<string> | null = null
    if (selected.size) {
      related = new Set(selected)
      for (const e of data.edges) {
        if (selected.has(e.source)) related.add(e.target)
        if (selected.has(e.target)) related.add(e.source)
      }
    }
    const attach = new Set(anchorEdgeKinds(lens))
    const regions = new Map<string, string[]>(Array.from(anchors, (a) => [a, []]))
    for (const e of data.edges) {
      if (!attach.has(e.kind)) continue
      const [anchor, paper] = anchors.has(e.target) ? [e.target, e.source] : [e.source, e.target]
      regions.get(anchor)?.push(paper)
    }
    return {
      byId,
      anchors,
      regions,
      kinds: new Set(data.nodes.map((n) => n.kind)),
      ghosts: data.nodes.some((n) => n.ghost),
      selected,
      related,
      nodes: [...data.nodes].sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind]),
      clusters: clusterPapers(data.nodes, data.edges, anchors, anchorEdgeKinds(lens)),
      paperCount: data.nodes.filter((n) => n.kind === 'paper' && !n.ghost).length,
      // The dimension lens tints its areas with the grouping dimension's own option colours.
      colours: colourKeys(
        manifest,
        projectId,
        colourBy ?? (lens.kind === 'dimension' ? (lens.dimensionId ?? undefined) : undefined),
      ),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `dark` swaps the palette colourKeys reads
  }, [data, lens, nodeIds, manifest, projectId, colourBy, dark])

  const repaint = () => {
    const s = sigma.current
    if (!s || !overlay.current) return
    const r = paint(overlay.current, s, view.current)
    boxes.current = r.boxes
    if (r.collapsed !== view.current.collapsed) {
      view.current.collapsed = r.collapsed
      s.refresh() // edges of collapsed papers appear/disappear
    }
  }

  // Push store-derived state into the painter and re-render sigma's edges.
  useLayoutEffect(() => {
    view.current = {
      ...view.current,
      ...derived,
      edges: data.edges,
      status,
      allLinks: allLinks || linksAtRest(lens),
      linksAtRest: linksAtRest(lens),
      hovered: null,
      drag: null,
    }
    setHover(null)
    sigma.current?.refresh()
    repaint()
  }, [derived, data.edges, status, allLinks, lens])

  // Sigma + pointer handling, created once per mount.
  useEffect(() => {
    const el = host.current!
    const s = new Sigma(scene, el, {
      renderLabels: false,
      enableEdgeEvents: false,
      defaultEdgeType: 'line',
      stagePadding: 110,
      minCameraRatio: 0.04,
      maxCameraRatio: 10,
      edgeReducer: (edge, a) => {
        const v = view.current
        const [src, dst] = scene.extremities(edge)
        const ends = [v.byId.get(src), v.byId.get(dst)]
        if (a.suggested || (v.collapsed && ends.some((n) => n?.kind === 'paper')))
          return { ...a, hidden: true }
        const colour = EDGE_COLOUR[a.kind as string] ?? EDGE_COLOUR['cites']!
        const size = EDGE_SIZE[a.kind as string] ?? 1
        // Lines on demand: only the hovered or selected node's, unless "Show all links" is on.
        const focus = (id: string) => v.selected.has(id) || v.hovered === id
        const on = focus(src) || focus(dst)
        if (on) return { ...a, color: colour, size: size + 0.8 }
        if (!showAllLinks.get() && !v.linksAtRest) return { ...a, hidden: true }
        return v.related
          ? { ...a, color: withAlpha(NEUTRAL, 0.08), size: 1 }
          : { ...a, color: colour, size }
      },
    })
    sigma.current = s
    s.on('afterRender', repaint)
    const camera = s.getCamera()
    setController({
      fit: () => void camera.animatedReset({ duration: 300 }),
      zoomIn: () => void camera.animatedZoom({ duration: 200 }),
      zoomOut: () => void camera.animatedUnzoom({ duration: 200 }),
      focus: (id) => {
        const d = s.getNodeDisplayData(id)
        if (d)
          void camera.animate(
            // Pan to the node without zooming in: the user keeps the context they chose.
            { x: d.x, y: d.y, ratio: camera.ratio },
            { duration: 400 },
          )
      },
    })

    const at = (e: MouseEvent): At => {
      const r = el.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    const nodeAt = (x: number, y: number) =>
      view.current.byId.get(hitTest(boxes.current, x, y) ?? '')
    const hoverAt = (x: number, y: number) => {
      const n = nodeAt(x, y)
      if ((n?.id ?? null) === view.current.hovered) return
      view.current.hovered = n?.id ?? null
      el.style.cursor = n ? 'pointer' : ''
      setHover(n ? { node: n, at: { x, y } } : null)
      s.refresh() // the hovered node's lines appear
      repaint()
    }

    // Press on a paper starts drag-to-connect; anywhere else sigma pans.
    let press: {
      node: GraphNode
      x: number
      y: number
      moved: boolean
      cancelled: boolean
    } | null = null
    let swallowClick = false
    s.on('downStage', ({ event }) => {
      wrap.current?.focus()
      const n =
        !('button' in event.original) || event.original.button === 0
          ? nodeAt(event.x, event.y)
          : undefined
      if (n && n.kind === 'paper' && !n.ghost) {
        press = { node: n, x: event.x, y: event.y, moved: false, cancelled: false }
        window.addEventListener('mouseup', release, { once: true })
      }
    })
    s.on('moveBody', ({ event, preventSigmaDefault }) => {
      if (!press) return hoverAt(event.x, event.y)
      preventSigmaDefault()
      if (press.cancelled) return
      if (!press.moved && Math.hypot(event.x - press.x, event.y - press.y) < 5) return
      if (!press.moved) {
        press.moved = true
        setHover(null)
        view.current.hovered = null
        const from = press.node
        view.current.targets = new Set(
          view.current.nodes.filter((n) => connectionFor(from, n)).map((n) => n.id),
        )
        view.current.linked = linkedTo(from.id, view.current.edges)
      }
      const over = hitTest(boxes.current, event.x, event.y)
      view.current.drag = {
        from: press.node.id,
        x: event.x,
        y: event.y,
        over: over && view.current.targets.has(over) ? over : null,
      }
      repaint()
    })
    // Esc abandons a drag in progress; the release that follows then connects nothing.
    const cancelDrag = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !press?.moved) return
      press.cancelled = true
      view.current.drag = null
      repaint()
    }
    window.addEventListener('keydown', cancelDrag)
    function release(e: MouseEvent) {
      const p = press
      press = null
      if (!p?.moved) return
      swallowClick = true
      setTimeout(() => (swallowClick = false))
      const over = view.current.drag?.over
      view.current.drag = null
      repaint()
      const target = over ? view.current.byId.get(over) : undefined
      const connection = target && connectionFor(p.node, target)
      if (!connection || !projectIdRef.current) return
      const names = { paper: p.node.label, target: target.label }
      if (connection.kind === 'claim') setPick({ connection, at: at(e), names })
      else void applyConnection(connection, projectIdRef.current, names)
    }

    s.on('clickStage', ({ event }) => {
      if (swallowClick) return
      const id = hitTest(boxes.current, event.x, event.y)
      if (id === NONE_CLUSTER) return
      const additive = event.original.shiftKey || event.original.ctrlKey || event.original.metaKey
      const cur = view.current.selected
      selectNodes(
        !id
          ? []
          : additive
            ? cur.has(id)
              ? [...cur].filter((x) => x !== id)
              : [...cur, id]
            : [id],
      )
    })
    s.on('doubleClickStage', ({ event, preventSigmaDefault }) => {
      const id = hitTest(boxes.current, event.x, event.y)
      const n = id ? view.current.byId.get(id) : undefined
      if (!id) return
      preventSigmaDefault()
      if (n?.kind === 'paper' && !n.ghost) {
        openPaper(entityId(n))
        navigate('reader')
      } else if (n && view.current.collapsed) {
        selectNodes([id])
        controller()?.focus(id)
      } else if (id === NONE_CLUSTER) void camera.animatedZoom({ duration: 300 })
    })
    s.on('rightClickStage', ({ event }) => {
      event.original.preventDefault()
      const n = nodeAt(event.x, event.y)
      if (!n) return
      if (!view.current.selected.has(n.id)) selectNodes([n.id])
      setMenu({ node: n, at: { x: event.x, y: event.y } })
    })
    s.on('leaveStage', () => hoverAt(-1e4, -1e4))

    const resize = new ResizeObserver(() => (s.refresh(), repaint()))
    resize.observe(el)
    return () => {
      resize.disconnect()
      window.removeEventListener('mouseup', release)
      window.removeEventListener('keydown', cancelDrag)
      setController(null)
      carryOver(scene)
      s.kill()
      sigma.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per mount; live values come through refs
  }, [])

  // Scene content and layout. Re-runs when the graph or lens changes; a cancelled run is redone in full.
  const stored = useRef<{ slot: string; positions: Positions } | null>(null)
  useEffect(() => {
    if (!projectId) return
    let stale = false
    let stop = () => {}
    const slot = `${projectId}|${key}`
    void (async () => {
      const first = stored.current?.slot !== slot
      if (first) {
        // A failed layout read falls back to a fresh layout.
        const positions = await window.strata.graph.layout(projectId, key).catch(() => ({}))
        if (stale) return
        stored.current = { slot, positions }
      }
      const fresh = syncScene(scene, data, lens)
      let settled = false
      stop = startFlow({
        graph: scene,
        nodes: data.nodes,
        lens,
        saved: stored.current!.positions,
        fresh,
        first,
        onSettled: (positions) => {
          settled = true
          stored.current = { slot, positions }
          saveLayout(projectId, key, positions)
        },
      })
      const cancel = stop
      stop = () => {
        cancel()
        if (!settled && stored.current?.slot === slot) stored.current = null // redo in full next time
      }
    })()
    return () => {
      stale = true
      stop()
    }
  }, [data, key, projectId, lens, scene])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    const first = nodeIds[0]
    const arrows: Record<string, [number, number]> = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowDown: [0, 1],
      ArrowUp: [0, -1],
    }
    if (e.key === 'Escape') {
      selectNodes([])
      setMenu(null)
    } else if (e.key === 'Enter' && first?.startsWith('paper:')) {
      openPaper(first.slice(6))
      navigate('reader')
    } else if ((e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) && first) {
      const b = boxes.current.find((x) => x.id === first)
      const node = derived.byId.get(first)
      if (b && node) setMenu({ node, at: { x: b.x + b.w / 2, y: b.y } })
    } else if (arrows[e.key]) {
      const [dx, dy] = arrows[e.key]!
      const next = nextInDirection(boxes.current, first ?? '', dx, dy)
      if (next && next !== NONE_CLUSTER) {
        selectNodes([next])
        controller()?.focus(next)
      }
    } else if (e.key === '+' || e.key === '=') controller()?.zoomIn()
    else if (e.key === '-') controller()?.zoomOut()
    else if (e.key === '0') controller()?.fit()
    else return
    e.preventDefault()
  }

  const noPapers = loadStatus === 'ready' && derived.paperCount === 0
  return (
    <div
      className="gc"
      ref={wrap}
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label="Graph canvas. Arrow keys move between nodes, Enter opens a paper, Escape clears the selection."
    >
      <div className="gc-stage" ref={host} />
      <canvas className="gc-overlay" ref={overlay} aria-hidden="true" />
      <p className="sr-only" role="status" aria-live="polite">
        {announce(derived.byId.get(nodeIds[0] ?? ''))}
      </p>
      {loadStatus === 'loading' && (
        <p className="gc-loading" role="status">
          Loading graph…
        </p>
      )}
      {loadStatus === 'error' && (
        <div className="gc-empty">
          <EmptyState
            title="Could not load the graph"
            action={
              <button className="btn btn-primary" onClick={retryGraph}>
                Retry
              </button>
            }
          >
            Something went wrong reading the vault. Try again.
          </EmptyState>
        </div>
      )}
      {noPapers && (
        <div className="gc-empty">
          <EmptyState
            title={projectId ? 'Your graph is empty' : 'Start with a project'}
            action={
              projectId ? (
                <button className="btn btn-primary" onClick={() => runCommand('add-paper')}>
                  Add your first paper
                </button>
              ) : (
                <button className="btn btn-primary" onClick={() => navigate('setup')}>
                  Open Setup
                </button>
              )
            }
          >
            {projectId
              ? 'Add a paper by DOI, title or PDF. Papers appear here as circles, linked to your research questions, claims and concepts. Drag a paper onto a question to link it.'
              : 'Create a project and its research questions in Setup, then come back to add papers.'}
          </EmptyState>
        </div>
      )}
      {lens.kind === 'dimension' && !lens.dimensionId && derived.paperCount > 0 && (
        <div className="gc-note-banner">
          Add a single- or multi-choice dimension in Setup to group papers by it.
        </div>
      )}
      <Legend
        manifest={manifest}
        projectId={projectId}
        colourBy={colourBy}
        colours={derived.colours}
        lens={lens.kind}
        kinds={derived.kinds}
        ghosts={derived.ghosts}
      />
      <ZoomControls />
      {hover && !menu && <HoverCard {...hover} />}
      {menu && <NodeMenu {...menu} onClose={() => (setMenu(null), wrap.current?.focus())} />}
      {pick && projectId && (
        <EvidencePicker
          at={pick.at}
          onClose={() => (setPick(null), wrap.current?.focus())}
          onPick={(type) => {
            void applyConnection(pick.connection, projectId, pick.names, type)
            setPick(null)
            wrap.current?.focus()
          }}
        />
      )}
    </div>
  )
}
