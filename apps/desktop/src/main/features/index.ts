import type { StrataApi } from '../../shared/api'
import { expose } from '../ipc'
import { claims } from './claims/handlers'
import { concepts } from './concepts/handlers'
import { graph } from './graph/handlers'
import { history } from './history/handlers'
import { importer } from './import/handlers'
import { papers } from './papers/handlers'
import { reader } from './reader/handlers'
import { search } from './search/handlers'
import { settings } from './settings/handlers'
import { vault } from './vault/handlers'

/** Wires every feature's handlers to IPC. A new feature adds one line here. */
export function registerFeatures(): void {
  const impls: { [N in keyof StrataApi]: StrataApi[N] } = {
    vault,
    settings,
    papers,
    claims,
    concepts,
    history,
    graph,
    search,
    import: importer,
    reader,
  }
  for (const [ns, impl] of Object.entries(impls)) expose(ns as keyof StrataApi, impl as never)
}
