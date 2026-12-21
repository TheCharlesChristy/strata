import { useState } from 'react'
import type { VaultManifest } from '@strata/core'
import { Button } from '@strata/ui'
import { setProject } from '../../stores/selection'
import { apply } from './apply'
import { Field } from './Field'
import { addProject, deleteProject, updateProject } from './model'

type Props = { manifest: VaultManifest; projectId: string }

/** Start another project: just a name. */
export function NewProject({ manifest, onDone }: { manifest: VaultManifest; onDone(): void }) {
  const [title, setTitle] = useState('')
  const create = async () => {
    const change = addProject(manifest, title.trim())
    setTitle('')
    await apply(change)
    setProject(change.id!)
    onDone()
  }
  return (
    <form
      className="card add-project"
      onSubmit={(e) => {
        e.preventDefault()
        if (title.trim()) void create()
      }}
    >
      <input
        aria-label="New project name"
        placeholder="Name of the new project"
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onDone()}
      />
      <Button variant="primary" type="submit" disabled={!title.trim()}>
        Create project
      </Button>
      <Button type="button" variant="quiet" onClick={onDone}>
        Cancel
      </Button>
    </form>
  )
}

/** The project's own name, and the rarely needed settings kept out of the way. */
export function ProjectSettings({ manifest, projectId }: Props) {
  const current = manifest.projects.find((p) => p.id === projectId)
  if (!current) return null
  return (
    <section aria-labelledby="details-h" className="block">
      <h2 id="details-h">Project settings</h2>
      <Field
        visibleLabel
        label="Project name"
        value={current.title}
        onCommit={(t) => void apply(updateProject(manifest, current.id, { title: t }))}
      />
      <Field
        visibleLabel
        multiline
        optional
        label="Inclusion and exclusion criteria"
        hint="Optional. Shown beside each paper while you review."
        placeholder="e.g. Include empirical studies of LLM review tools; exclude opinion pieces"
        value={current.criteriaMd ?? ''}
        onCommit={(t) =>
          void apply(updateProject(manifest, current.id, { criteriaMd: t || undefined }))
        }
      />
      <div className="row">
        <Button
          onClick={() =>
            void apply(
              updateProject(manifest, current.id, { archived: !current.archived || undefined }),
              current.archived ? undefined : `Archived ${current.title}`,
            )
          }
        >
          {current.archived ? 'Restore project' : 'Archive project'}
        </Button>
        {current.archived && (
          <Button
            onClick={async () => {
              if (
                window.confirm(
                  `Delete ${current.title}? Its questions, categories and coding are removed. Papers stay in your library. You can undo right after.`,
                )
              ) {
                await apply(deleteProject(manifest, current.id), `Deleted ${current.title}`)
                setProject(null)
              }
            }}
          >
            Delete project
          </Button>
        )}
        <span className="hint">
          {current.archived
            ? 'Archived projects keep all their data.'
            : 'Archiving hides the project without deleting anything.'}
        </span>
      </div>
    </section>
  )
}
