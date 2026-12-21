import { useState } from 'react'
import type { Dimension, DimensionType, PaperProjectData, VaultManifest } from '@strata/core'
import { apply, confirmClear } from './apply'
import { Field } from './Field'
import {
  addDimension,
  addOption,
  CHOICE_TYPES,
  deleteDimension,
  dimensionsOf,
  removeOption,
  setColourBy,
  TYPE_LABELS,
  updateDimension,
  updateOption,
} from './model'

type Props = { manifest: VaultManifest }

/** The three kinds worth offering. Older projects may hold others; they keep working and show as they are. */
const KINDS: Partial<Record<DimensionType, string>> = {
  single: 'Pick one',
  multi: 'Pick several',
  text: 'Free text',
}

function KindSelect({
  label,
  value,
  onChange,
}: {
  label: string
  value: DimensionType
  onChange(type: DimensionType): void
}) {
  const kinds = value in KINDS ? KINDS : { ...KINDS, [value]: TYPE_LABELS[value] }
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as DimensionType)}
    >
      {Object.entries(kinds).map(([t, l]) => (
        <option key={t} value={t}>
          {l}
        </option>
      ))}
    </select>
  )
}

function CategoryCard({ manifest, dim }: Props & { dim: Dimension }) {
  const [draft, setDraft] = useState('')
  const used = (data: PaperProjectData) => (data.values[dim.id]?.length ?? 0) > 0
  const retype = async (type: DimensionType) => {
    const change = updateDimension(manifest, dim.id, { type })
    if (!change.migrations || (await confirmClear(dim.projectId, `${dim.name} values`, used)))
      await apply(change)
  }
  const remove = async () => {
    if (await confirmClear(dim.projectId, `${dim.name} values`, used))
      await apply(deleteDimension(manifest, dim.id), `Deleted ${dim.name}`)
  }
  return (
    <li className="card">
      <div className="row">
        <Field
          className="grow dim-name"
          label={`Name of dimension ${dim.name}`}
          value={dim.name}
          onCommit={(name) => void apply(updateDimension(manifest, dim.id, { name }))}
        />
        <KindSelect
          label={`Type of ${dim.name}`}
          value={dim.type}
          onChange={(t) => void retype(t)}
        />
        <button className="x-btn" aria-label={`Delete ${dim.name}`} title="Delete" onClick={remove}>
          ×
        </button>
      </div>
      {CHOICE_TYPES.includes(dim.type) && (
        <>
          <ul className="rows">
            {dim.options.map((o) => (
              <li key={o.id} className="rq-row">
                <Field
                  className="grow"
                  label={`Name of option ${o.label}`}
                  value={o.label}
                  onCommit={(label) => void apply(updateOption(manifest, dim.id, o.id, { label }))}
                />
                <button
                  className="x-btn"
                  aria-label={`Remove ${o.label}`}
                  title="Remove"
                  onClick={() =>
                    void apply(
                      removeOption(manifest, dim.id, o.id),
                      `Removed ${o.label}; its values were cleared`,
                    )
                  }
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <form
            className="add-row"
            onSubmit={(e) => {
              e.preventDefault()
              const label = draft.trim()
              if (!label) return
              setDraft('')
              void apply(addOption(manifest, dim.id, label))
            }}
          >
            <input
              aria-label={`New option for ${dim.name}`}
              placeholder="Add an option, e.g. Case study"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button className="btn" type="submit" disabled={!draft.trim()}>
              Add
            </button>
          </form>
        </>
      )}
    </li>
  )
}

/** Categories: ways to sort papers, such as method or dataset. Each becomes a column and a map view. */
export function DimensionEditor({ manifest, projectId }: Props & { projectId: string }) {
  const dims = dimensionsOf(manifest, projectId)
  const [name, setName] = useState('')
  const [type, setType] = useState<DimensionType>('single')
  const add = () => {
    const added = addDimension(manifest, projectId, name.trim(), type)
    // The first category with choices also colours the papers, so the map shows it straight away.
    const colours = CHOICE_TYPES.includes(type) && !dims.some((d) => d.colourByDefault)
    void apply(
      colours ? { ...setColourBy(added.manifest, projectId, added.id!), id: added.id } : added,
    )
  }
  return (
    <section aria-labelledby="dim-h" className="block">
      <h2 id="dim-h">Categories</h2>
      <p className="block-hint">
        Ways to sort papers, like method or dataset. Optional. Each one becomes a column in Papers
        and a way to group the map.
      </p>
      {dims.length > 0 && (
        <ul className="rows">
          {dims.map((d) => (
            <CategoryCard key={d.id} manifest={manifest} dim={d} />
          ))}
        </ul>
      )}
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          setName('')
          add()
        }}
      >
        <input
          aria-label="New dimension name"
          placeholder={dims.length ? 'Add another category' : 'e.g. Methodology'}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <KindSelect label="New dimension type" value={type} onChange={setType} />
        <button className="btn" type="submit" disabled={!name.trim()}>
          Add
        </button>
      </form>
    </section>
  )
}
