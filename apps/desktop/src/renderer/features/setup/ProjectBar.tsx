import { useState } from 'react'
import type { VaultManifest } from '@strata/core'
import { Button } from '@strata/ui'
import { setProject } from '../../stores/selection'
import { apply } from './apply'
import { Field } from './Field'
import { addProject, deleteProject, updateProject } from './model'

type Props = { manifest: VaultManifest; projectId: string | null }

/**
 * Page header: which project you are editing, with switching and creating as clearly
 * labelled header actions, then that project's own details.
 */
export function ProjectBar({ manifest, projectId }: Props) {
  const [creating, setCreating] = useState(false)
  const current = manifest.projects.find((p) => p.id === projectId)
  const showNew = creating || manifest.projects.length === 0

  return (
    <>
      <header className="setup-head">
        <div>
          <h1>Project setup</h1>
          <p className="setup-hint">
            {current
              ? 'Research questions and dimensions you add here become nodes on this project’s graph.'
              : 'A project is one literature review. Create one to start mapping papers.'}
          </p>
        </div>
        {manifest.projects.length > 0 && (
          <div className="setup-head-actions">
            <label className="field">
              <span className="field-label">Editing project</span>
              <select value={projectId ?? ''} onChange={(e) => setProject(e.target.value)}>
                {manifest.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                    {p.archived ? ' (archived)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <Button onClick={() => setCreating(true)}>+ New project</Button>
          </div>
        )}
      </header>

      {showNew && (
        <NewProject
          manifest={manifest}
          first={manifest.projects.length === 0}
          onDone={() => setCreating(false)}
        />
      )}

      {current && (
        <section aria-labelledby="details-h" className="setup-section setup-card">
          <h2 id="details-h">Project details</h2>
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
            hint="Optional. Shown beside each paper while you triage."
            placeholder="e.g. Include empirical studies of LLM review tools; exclude opinion pieces"
            value={current.criteriaMd ?? ''}
            onCommit={(t) =>
              void apply(updateProject(manifest, current.id, { criteriaMd: t || undefined }))
            }
          />
          <div className="setup-row">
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
              {current.archived ? 'Restore project' : 'Archive project'}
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
                Delete project
              </Button>
            )}
            <span className="field-hint">
              {current.archived
                ? 'Archived projects keep all their data. Restore to work on it again.'
                : 'Archiving hides the project without deleting anything.'}
            </span>
          </div>
        </section>
      )}
    </>
  )
}

function NewProject({
  manifest,
  first,
  onDone,
}: {
  manifest: VaultManifest
  first: boolean
  onDone(): void
}) {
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
      className="setup-card setup-section"
      onSubmit={(e) => {
        e.preventDefault()
        if (title.trim()) void create()
      }}
    >
      <h2>{first ? 'Create your first project' : 'New project'}</h2>
      <label className="field">
        <span className="field-label">New project name</span>
        <input
          placeholder="e.g. LLMs in code review"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && !first && onDone()}
        />
      </label>
      <div className="setup-row">
        <Button variant="primary" type="submit" disabled={!title.trim()}>
          Create project
        </Button>
        {!first && <Button onClick={onDone}>Cancel</Button>}
      </div>
    </form>
  )
}
