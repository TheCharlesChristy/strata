import { useEffect, useState } from 'react'
import { useStore } from '../../lib/store'
import { useManifest } from '../../stores/manifest'
import { newProjectRequest, useSelection } from '../../stores/selection'
import type { RouteDef } from '../../shell/routes'
import { DimensionEditor } from './DimensionEditor'
import { FirstRun } from './FirstRun'
import { NewProject, ProjectSettings } from './ProjectBar'
import { RqEditor } from './RqEditor'
import './setup.css'

function SetupRoute() {
  const manifest = useManifest()
  const { projectId } = useSelection()
  const requested = useStore(newProjectRequest)
  const [creating, setCreating] = useState(false)
  useEffect(() => {
    if (!requested) return
    setCreating(true)
    newProjectRequest.set(false)
  }, [requested])
  if (!manifest) return null
  const current = manifest.projects.find((p) => p.id === projectId)

  if (!current && !creating)
    return (
      <section className="route">
        <FirstRun />
      </section>
    )

  return (
    <section className="route">
      <div className="page">
        <header className="page-head">
          <h1>{current?.title ?? 'New project'}</h1>
          <p>
            Your questions and categories shape the map and the papers list. Changes save as you
            type.
          </p>
        </header>
        {creating && <NewProject manifest={manifest} onDone={() => setCreating(false)} />}
        {current && (
          <>
            <RqEditor manifest={manifest} projectId={current.id} />
            <DimensionEditor manifest={manifest} projectId={current.id} />
            <ProjectSettings manifest={manifest} projectId={current.id} />
          </>
        )}
      </div>
    </section>
  )
}

export const route: RouteDef = {
  id: 'setup',
  label: 'Project',
  icon: 'setup',
  component: SetupRoute,
  order: 30,
  nav: true,
}
