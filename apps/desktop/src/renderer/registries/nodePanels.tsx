import type { ComponentType } from 'react'
import type { GraphNode, NodeKind } from '@strata/core'
import { createRegistry } from '../lib/registry'
import { SidePanel } from '../shell/SidePanel'
import { useGraph } from '../stores/graph'
import { useSelection } from '../stores/selection'

export interface NodePanelProps {
  node: GraphNode
}

/** `id` is the node kind the panel renders. */
interface NodePanel {
  id: NodeKind
  component: ComponentType<NodePanelProps>
}

const panels = createRegistry<NodePanel>()
export const registerNodePanel = (kind: NodeKind, component: ComponentType<NodePanelProps>) =>
  panels.register({ id: kind, component })

/** Renders the right-panel content of the (first) selected node using the panel registered for its kind. */
export function NodePanelHost() {
  const { nodeIds } = useSelection()
  const { nodes } = useGraph()
  const registered = panels.use()
  const node = nodes.find((n) => n.id === nodeIds[0])
  const Panel = node && registered.find((p) => p.id === node.kind)?.component
  return Panel ? (
    <SidePanel>
      <Panel node={node} />
    </SidePanel>
  ) : null
}
