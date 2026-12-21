import { useState } from 'react'
import { Button } from '@strata/ui'
import { setProject } from '../../stores/selection'
import { useManifest } from '../../stores/manifest'
import { apply } from './apply'
import { addProject, addRq } from './model'

/** Shown wherever a screen needs a project and there is none: one question, one button. */
export function FirstRun() {
  const manifest = useManifest()
  const [title, setTitle] = useState('')
  const [question, setQuestion] = useState('')
  if (!manifest) return null

  const create = async () => {
    const created = addProject(manifest, title.trim())
    const withQuestion = question.trim()
      ? addRq(created.manifest, created.id!, question.trim())
      : created
    await apply({ ...withQuestion, id: created.id })
    setProject(created.id!)
  }

  return (
    <div className="first-run">
      <div>
        <h1>What are you researching?</h1>
        <p>
          A project is one literature review. Name it, add the question behind it if you have one,
          and start adding papers.
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (title.trim()) void create()
        }}
      >
        <label>
          Project name
          <input
            autoFocus
            placeholder="e.g. LLMs in code review"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label>
          Research question <small>Optional. You can add more later.</small>
          <input
            placeholder="e.g. How do LLM assistants affect defect detection?"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>
        <Button variant="primary" type="submit" disabled={!title.trim()}>
          Start project
        </Button>
      </form>
    </div>
  )
}
