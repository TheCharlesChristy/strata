import type { ComponentType } from 'react'
import { createRegistry } from '../lib/registry'

/** Named places where a screen lets other features add UI. Add a name here when a host needs one. */
export interface SlotProps {
  /** Reader side panel for the open paper. Host: reader route. */
  'reader.panel': { paperId: string }
  /** Built-in browser pane. Host: reader route, which reopens the paper as a PDF after `onSaved`. */
  'reader.webview': { paperId: string; url: string; onSaved: () => void }
  /** Extra sections of a paper's side panel, after its coding. Host: graph-panel PaperPanel. */
  'paper.panel': { paperId: string; projectId: string | null }
  /** Under the byline of the inbox card being triaged; `text` is its title and abstract. Host: PaperCard. */
  'triage.card': { paperId: string; title: string; text: string }
  /** Bottom-centre of the graph (inbox pill/tray). Host: graph route. */
  'graph.bottom': Record<never, never>
  /** Dialogs and overlays mounted once for the whole app. Host: GlobalUi. */
  'app.overlay': Record<never, never>
}
export type SlotName = keyof SlotProps

interface Entry {
  id: string
  slot: SlotName
  component: ComponentType<object>
}

const entries = createRegistry<Entry>()

/** Contributes a component to a slot; `id` must be unique per contribution. */
export const registerSlot = <N extends SlotName>(
  slot: N,
  id: string,
  component: ComponentType<SlotProps[N]>,
) => entries.register({ id: `${slot}/${id}`, slot, component: component as ComponentType<object> })

/** Renders everything contributed to `name`, in registration order. */
export function Slot<N extends SlotName>({ name, ...props }: { name: N } & SlotProps[N]) {
  return entries
    .use()
    .filter((e) => e.slot === name)
    .map(({ id, component: C }) => <C key={id} {...(props as object)} />)
}
