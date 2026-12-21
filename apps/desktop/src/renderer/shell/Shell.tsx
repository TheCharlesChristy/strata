import { useState } from 'react'
import { Button, Icon } from '@strata/ui'
import { setVault } from '../lib/vault'
import { formatShortcut, useKeybindings } from '../commands/keybindings'
import { runCommand, useCommands, type Command } from '../commands/registry'
import { redo, undo } from '../lib/history'
import { Menu } from '../lib/Menu'
import { Slot } from '../registries/slots'
import { useGraphSync } from '../stores/graph'
import { useManifest, useManifestSync } from '../stores/manifest'
import { setProject, useSelection } from '../stores/selection'
import { Toasts } from '../toasts/toasts'
import { navigate, useRoute } from './router'
import { navRoutes, routes } from './routes'
import { SidePanelSlot } from './SidePanel'

const globalCommands: Command[] = [
  { id: 'edit.undo', title: 'Undo', shortcut: 'Mod+Z', run: undo },
  { id: 'edit.redo', title: 'Redo', shortcut: 'Mod+Shift+Z', run: redo },
  ...navRoutes.map((r, i) => ({
    id: `go.${r.id}`,
    title: `Go to ${r.label}`,
    shortcut: `Mod+${i + 1}`,
    run: () => navigate(r.id),
  })),
  { id: 'go.settings', title: 'Open settings', shortcut: 'Mod+,', run: () => navigate('settings') },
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

/**
 * The project you are in. Its menu goes to the list of projects or to settings; it lists other
 * projects only for a folder that still holds several from before.
 */
function ProjectMenu() {
  const manifest = useManifest()
  const { projectId } = useSelection()
  const projects = manifest?.projects ?? []
  const current = projects.find((p) => p.id === projectId)
  return (
    <Menu
      label={current?.title ?? 'Project'}
      title="Projects and settings"
      className="project-menu"
    >
      {(close) => (
        <>
          {projects.length > 1 &&
            projects.map((p) => (
              <button
                key={p.id}
                className="menu-item"
                aria-current={p.id === projectId ? 'true' : undefined}
                onClick={() => (setProject(p.id), close())}
              >
                {p.title}
              </button>
            ))}
          {projects.length > 1 && <hr />}
          <button className="menu-item" onClick={() => (setVault(null), close())}>
            Switch project…
          </button>
          <button className="menu-item" onClick={() => (navigate('settings'), close())}>
            Settings
          </button>
        </>
      )}
    </Menu>
  )
}

/** Top bar + routed main area + right side-panel slot. */
export function Shell() {
  useManifestSync()
  useGraphSync()
  const active = useRoute()
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  const route = routes.find((r) => r.id === active) ?? routes[0]!
  const tab = route.parent ?? route.id
  const Route = route.component

  return (
    <SidePanelSlot.Provider value={slot}>
      <div className="app">
        <header className="topbar">
          <span className="wordmark">Strata</span>
          <span className="crumb-sep" aria-hidden="true">
            /
          </span>
          <ProjectMenu />
          <nav className="tabs" aria-label="Main">
            {navRoutes.map((r) => (
              <button
                key={r.id}
                className="tab"
                title={r.hint}
                aria-current={r.id === tab ? 'page' : undefined}
                onClick={() => navigate(r.id)}
              >
                {r.label}
              </button>
            ))}
          </nav>
          <span className="grow" />
          <button
            className="search-btn"
            aria-label="Search and commands"
            onClick={() => runCommand('palette.open')}
          >
            <Icon name="search" size={15} />
            <span>Search</span>
            <kbd>{formatShortcut('Mod+K')}</kbd>
          </button>
          <Button variant="primary" onClick={() => runCommand('add-paper')}>
            <Icon name="plus" size={14} /> Add papers
          </Button>
        </header>
        <div className="shell">
          <main className="main">
            <Route />
          </main>
          <aside className="side-panel" ref={setSlot} aria-label="Details" />
        </div>
      </div>
    </SidePanelSlot.Provider>
  )
}
