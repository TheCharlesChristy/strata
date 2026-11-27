import type { ComponentType } from 'react'
import type { IconName } from '@strata/ui'
import { route as graph } from '../features/graph'
import { route as inbox } from '../features/inbox'
import { route as reader } from '../features/reader'
import { route as settings } from '../features/settings'
import { route as setup } from '../features/setup'

export interface RouteDef {
  id: string
  label: string
  icon: IconName
  component: ComponentType
}

/** Rail order. Each feature folder exports its own `route`; the shell never imports their internals. */
export const routes: readonly RouteDef[] = [graph, reader, inbox, setup, settings]
