import { useManifest } from '../../stores/manifest'
import { useSelection } from '../../stores/selection'
import type { RouteDef } from '../../shell/routes'
import { DimensionEditor } from './DimensionEditor'
import { Preview } from './Preview'
import { ProjectBar } from './ProjectBar'
import { RqEditor } from './RqEditor'
import './setup.css'

function SetupRoute() {
  const manifest = useManifest()
  const { projectId } = useSelection()
  if (!manifest) return null
  const ready = projectId && manifest.projects.some((p) => p.id === projectId)

  return (
    <section className="route setup">
      <div className="setup-main">
        <ProjectBar manifest={manifest} projectId={projectId} />
        {ready ? (
          <>
            <RqEditor manifest={manifest} projectId={projectId} />
            <DimensionEditor manifest={manifest} projectId={projectId} />
          </>
        ) : null}
      </div>
      {ready && <Preview manifest={manifest} projectId={projectId} />}
    </section>
  )
}

export const route: RouteDef = {
  id: 'setup',
  label: 'Setup',
  icon: 'setup',
  component: SetupRoute,
  order: 40,
}
