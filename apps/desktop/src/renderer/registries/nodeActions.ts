import type { GraphNode, NodeKind } from '@strata/core'
import { createRegistry } from '../lib/registry'

/** An entry of the node context menu. Also register a command if it needs a keyboard shortcut. */
export interface NodeAction {
  id: string
  title: string
  /** Omit for every kind. */
  kinds?: readonly NodeKind[]
  /** Hide the action for nodes it cannot act on. */
  when?(node: GraphNode): boolean
  run(node: GraphNode): void
}

const actions = createRegistry<NodeAction>()
export const registerNodeAction = actions.register
export const useNodeActions = (node: GraphNode): readonly NodeAction[] =>
  actions.use().filter((a) => (!a.kinds || a.kinds.includes(node.kind)) && (a.when?.(node) ?? true))
