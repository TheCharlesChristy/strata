import { useState } from 'react'
import { Icon } from '@strata/ui'
import { useKeybindings } from '../commands/keybindings'
import { useCommands, type Command } from '../commands/registry'
import { redo, undo } from '../lib/history'
import { Slot } from '../registries/slots'
import { useGraphSync } from '../stores/graph'
import { useManifestSync } from '../stores/manifest'
import { Toasts } from '../toasts/toasts'
import { navigate, useRoute } from './router'
import { routes } from './routes'
import { SidePanelSlot } from './SidePanel'

const globalCommands: Command[] = [
  { id: 'edit.undo', title: 'Undo', shortcut: 'Mod+Z', run: undo },
  { id: 'edit.redo', title: 'Redo', shortcut: 'Mod+Shift+Z', run: redo },
  ...routes.map((r, i) => ({
    id: `go.${r.id}`,
    title: `Go to ${r.label}`,
    shortcut: `Mod+${i + 1}`,
    run: () => navigate(r.id),
  })),
]

/** Wiring shared by every screen, including the welcome screen. */
export function GlobalUi() {
  useCommands(globalCommands)
  useKeybindings()
  return (
    <>
      <Slot name="app.overlay" />
      <Toasts />
    </>
  )
}

/** Left rail + routed main area + right side-panel slot. */
export function Shell() {
  useManifestSync()
  useGraphSync()
  const active = useRoute()
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const Route = (routes.find((r) => r.id === active) ?? routes[0]!).component

  return (
    <SidePanelSlot.Provider value={slot}>
      <div className="shell">
        <nav className="rail" aria-label="Main">
          {routes.map((r) => (
            <button
              key={r.id}
              className="rail-btn"
              aria-label={r.label}
              aria-current={r.id === active ? 'page' : undefined}
              title={r.label}
              onClick={() => navigate(r.id)}
            >
              <Icon name={r.icon} />
              <span>{r.label}</span>
            </button>
          ))}
        </nav>
        <main className="main">
          <Route />
        </main>
        <aside className="side-panel" ref={setSlot} aria-label="Details" />
      </div>
    </SidePanelSlot.Provider>
  )
}
