import type { RouteDef } from '../../shell/routes'
import { register } from '../../commands/registry'
import { navigate } from '../../shell/router'
import { registerLens, useActiveLens, useLenses } from '../../registries/lenses'
import { NodePanelHost } from '../../registries/nodePanels'
import { registerNodeAction } from '../../registries/nodeActions'
import { Slot } from '../../registries/slots'
import { openPaper } from '../../stores/selection'
import { GraphCanvas } from './GraphCanvas'
import { controller } from './state'
import { TopBar } from './ui/TopBar'
import './graph.css'

registerLens({
  id: 'graph',
  label: 'Research questions',
  order: 10,
  component: () => <GraphCanvas kind="rq" />,
})
registerLens({
  id: 'graph-dimension',
  label: 'By dimension',
  order: 20,
  component: () => <GraphCanvas kind="dimension" />,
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

register({
  id: 'graph.fit',
  title: 'Fit graph to window',
  shortcut: 'Mod+0',
  run: () => controller()?.fit(),
})
register({
  id: 'graph.zoom-in',
  title: 'Zoom graph in',
  shortcut: 'Mod+=',
  run: () => controller()?.zoomIn(),
})
register({
  id: 'graph.zoom-out',
  title: 'Zoom graph out',
  shortcut: 'Mod+-',
  run: () => controller()?.zoomOut(),
})
register({
  id: 'graph.jump',
  title: 'Jump to node',
  shortcut: 'Mod+J',
  run: () => {
    navigate('graph')
    setTimeout(() => document.getElementById('graph-jump')?.focus())
  },
})

/** The graph route: the active lens fills the window, with the floating bar and bottom slot above it. */
function GraphRoute() {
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
