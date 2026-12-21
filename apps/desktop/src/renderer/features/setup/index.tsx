import { useManifest } from '../../stores/manifest'
import { useSelection } from '../../stores/selection'
import type { RouteDef } from '../../shell/routes'
import { apply } from './apply'
import { DimensionEditor } from './DimensionEditor'
import { Field } from './Field'
import { updateProject } from './model'
import { RqEditor } from './RqEditor'
import './setup.css'

function SetupRoute() {
  const manifest = useManifest()
  const { projectId } = useSelection()
  const current = manifest?.projects.find((p) => p.id === projectId)
  if (!manifest || !current) return null

  return (
    <section className="route">
      <div className="page">
        <header className="page-head">
          <Field
            className="project-name"
            label="Project name"
            value={current.title}
            onCommit={(t) => void apply(updateProject(manifest, current.id, { title: t }))}
          />
        </header>
        <RqEditor manifest={manifest} projectId={current.id} />
        <DimensionEditor manifest={manifest} projectId={current.id} />
      </div>
    </section>
  )
}

export const route: RouteDef = {
  id: 'setup',
  label: 'Project',
  hint: 'Your research questions and the categories you sort papers by',
  icon: 'setup',
  component: SetupRoute,
  order: 30,
  nav: true,
}
