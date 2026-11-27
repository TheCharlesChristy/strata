import { useCommands } from '../../commands/registry'
import { useManifest } from '../../stores/manifest'
import { useSelection } from '../../stores/selection'
import type { RouteDef } from '../../shell/routes'
import { navigate } from '../../shell/router'
import { DimensionEditor } from './DimensionEditor'
import { Preview } from './Preview'
import { ProjectBar } from './ProjectBar'
import { RqEditor } from './RqEditor'
import './setup.css'

function SetupRoute() {
  const manifest = useManifest()
  const { projectId } = useSelection()
  useCommands([{ id: 'setup.open', title: 'Project setup', run: () => navigate('setup') }])
  if (!manifest) return null
  const ready = projectId && manifest.projects.some((p) => p.id === projectId)

  return (
    <section className="route setup">
      <div className="setup-main">
        <h1>Project setup</h1>
        <ProjectBar manifest={manifest} projectId={projectId} />
        {ready ? (
          <>
            <RqEditor manifest={manifest} projectId={projectId} />
            <DimensionEditor manifest={manifest} projectId={projectId} />
          </>
        ) : (
          <p className="setup-hint">
            A project is one literature review. Its research questions and dimensions decide how
            your papers are linked and compared. You can keep several projects in one vault.
          </p>
        )}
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
