import { useState } from 'react'
import type { VaultManifest } from '@strata/core'
import { Button } from '@strata/ui'
import { setProject } from '../../stores/selection'
import { apply } from './apply'
import { Field } from './Field'
import { addProject, deleteProject, updateProject } from './model'

/** Switch between projects, create one, rename or archive the selected one. */
export function ProjectBar({
  manifest,
  projectId,
}: {
  manifest: VaultManifest
  projectId: string | null
}) {
  const [title, setTitle] = useState('')
  const current = manifest.projects.find((p) => p.id === projectId)

  const create = async () => {
    const change = addProject(manifest, title.trim())
    setTitle('')
    await apply(change)
    setProject(change.id!)
  }

  return (
    <header className="setup-projects">
      {manifest.projects.length > 0 && (
        <div className="setup-row">
          <select
            aria-label="Project"
            value={projectId ?? ''}
            onChange={(e) => setProject(e.target.value)}
          >
            {manifest.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
                {p.archived ? ' (archived)' : ''}
              </option>
            ))}
          </select>
          {current && (
            <>
              <Field
                className="setup-grow"
                label="Project name"
                value={current.title}
                onCommit={(t) => void apply(updateProject(manifest, current.id, { title: t }))}
              />
              <Button
                onClick={() =>
                  void apply(
                    updateProject(manifest, current.id, {
                      archived: !current.archived || undefined,
                    }),
                    current.archived ? undefined : `Archived ${current.title}`,
                  )
                }
              >
                {current.archived ? 'Restore' : 'Archive'}
              </Button>
              {current.archived && (
                <Button
                  onClick={async () => {
                    if (
                      window.confirm(
                        `Delete ${current.title}? Its questions, dimensions and coding are removed. Papers stay in your library. You can undo right after.`,
                      )
                    ) {
                      await apply(deleteProject(manifest, current.id), `Deleted ${current.title}`)
                      setProject(null)
                    }
                  }}
                >
                  Delete
                </Button>
              )}
            </>
          )}
        </div>
      )}
      {current && (
        <Field
          multiline
          optional
          label="Inclusion and exclusion criteria"
          placeholder="Inclusion and exclusion criteria, shown beside each paper while you triage"
          value={current.criteriaMd ?? ''}
          onCommit={(t) =>
            void apply(updateProject(manifest, current.id, { criteriaMd: t || undefined }))
          }
        />
      )}
      <form
        className="setup-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (title.trim()) void create()
        }}
      >
        <input
          className="setup-grow"
          aria-label="New project name"
          placeholder={
            manifest.projects.length
              ? 'New project…'
              : 'Name your first project, e.g. Graph tooling review'
          }
          autoFocus={manifest.projects.length === 0}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Button variant="primary" type="submit" disabled={!title.trim()}>
          Create project
        </Button>
      </form>
    </header>
  )
}
