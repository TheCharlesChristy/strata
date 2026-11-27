import type { Paper } from '@strata/core'
import { toggleChoice } from './actions'
import { selectedKeys, type Coding } from './coding'

/** Click-to-connect buttons for the colour-by choices; keys 1-9 do the same while focus is inside. */
export function ChoiceButtons({
  paper,
  projectId,
  coding,
}: {
  paper: Paper
  projectId: string
  coding: Coding
}) {
  const selected = selectedKeys(paper, projectId, coding)
  const toggle = (key: string) =>
    void toggleChoice(paper, projectId, coding, key, selected.has(key))
  return (
    <div
      className="rp-choices"
      role="group"
      aria-label={coding.name}
      onKeyDown={(e) => {
        const choice = /^[1-9]$/.test(e.key) && coding.choices[Number(e.key) - 1]
        if (choice) toggle(choice.key)
      }}
    >
      {coding.choices.map((c, i) => (
        <button
          key={c.key}
          className="rp-choice"
          aria-pressed={selected.has(c.key)}
          title={i < 9 ? `Press ${i + 1}` : undefined}
          onClick={() => toggle(c.key)}
        >
          <span className="rp-dot" style={{ background: c.colour }} />
          {c.label}
        </button>
      ))}
    </div>
  )
}
