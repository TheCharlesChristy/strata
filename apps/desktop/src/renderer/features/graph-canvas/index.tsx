import type { RouteDef } from '../../shell/routes'
import { register, useCommands } from '../../commands/registry'
import { navigate } from '../../shell/router'
import { registerLens, useActiveLens, useLenses } from '../../registries/lenses'
import { NodePanelHost } from '../../registries/nodePanels'
import { registerNodeAction } from '../../registries/nodeActions'
import { Slot, registerSlot } from '../../registries/slots'
import { getSelection, openPaper } from '../../stores/selection'
import { GraphCanvas } from './GraphCanvas'
import { controller, showAllLinks } from './state'
import { ConnectPicker, openConnectPicker } from './ui/ConnectPicker'
import { TopBar } from './ui/TopBar'
import './graph.css'

registerLens({
  id: 'graph',
  label: 'Questions',
  order: 10,
  component: () => <GraphCanvas kind="rq" />,
})
registerLens({
  id: 'graph-argument',
  label: 'Argument',
  order: 15,
  component: () => <GraphCanvas kind="argument" />,
})
registerLens({
  id: 'graph-dimension',
  label: 'By dimension',
  order: 20,
  component: () => <GraphCanvas kind="dimension" />,
})
registerLens({
  id: 'graph-citations',
  label: 'Citations',
  order: 25,
  component: () => <GraphCanvas kind="citations" />,
})

registerNodeAction({
  id: 'graph.open-reader',
  title: 'Open in reader',
  kinds: ['paper'],
  when: (n) => !n.ghost,
  run: (n) => {
    openPaper(n.id.slice('paper:'.length))
    navigate('reader')
  },
})

registerNodeAction({
  id: 'graph.connect',
  title: 'Connect to…',
  kinds: ['paper'],
  when: (n) => !n.ghost,
  run: openConnectPicker,
})
registerSlot('app.overlay', 'connect-picker', ConnectPicker)

register({
  id: 'graph.jump',
  title: 'Jump to node',
  shortcut: 'Mod+J',
  run: () => {
    navigate('graph')
    setTimeout(() => document.getElementById('graph-jump')?.focus())
  },
})

register({
  id: 'graph.show-selection',
  title: 'Show selection in graph',
  run: () => {
    navigate('graph')
    const id = getSelection().nodeIds[0]
    if (id) setTimeout(() => controller()?.focus(id), 500) // after the canvas mounts and lays out
  },
})

// Mounted with the graph so Mod+0/=/- reach the PDF viewer while the reader is open.
const viewCommands = [
  {
    id: 'graph.toggle-links',
    title: 'Show all links / links on hover',
    shortcut: 'Mod+L',
    run: () => showAllLinks.set(!showAllLinks.get()),
  },
  {
    id: 'graph.fit',
    title: 'Fit graph to window',
    shortcut: 'Mod+0',
    run: () => controller()?.fit(),
  },
  {
    id: 'graph.zoom-in',
    title: 'Zoom graph in',
    shortcut: 'Mod+=',
    run: () => controller()?.zoomIn(),
  },
  {
    id: 'graph.zoom-out',
    title: 'Zoom graph out',
    shortcut: 'Mod+-',
    run: () => controller()?.zoomOut(),
  },
]

/** The graph route: the active lens fills the window, with the floating bar and bottom slot above it. */
function GraphRoute() {
  useCommands(viewCommands)
  const lenses = useLenses()
  const active = useActiveLens()
  const Lens = (lenses.find((l) => l.id === active) ?? lenses[0])?.component
  return (
    <section className="gc-route">
      {Lens && <Lens />}
      <TopBar />
      <div className="gc-bottom">
        <Slot name="graph.bottom" />
      </div>
      <NodePanelHost />
    </section>
  )
}

export const route: RouteDef = {
  id: 'graph',
  label: 'Graph',
  icon: 'graph',
  component: GraphRoute,
  order: 10,
}
