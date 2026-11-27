import { useState } from 'react'
import type {
  Dimension,
  DimensionOption,
  DimensionType,
  PaperProjectData,
  VaultManifest,
} from '@strata/core'
import { Button } from '@strata/ui'
import { apply, confirmClear } from './apply'
import { Field } from './Field'
import {
  addDimension,
  addOption,
  CHOICE_TYPES,
  deleteDimension,
  dimensionsOf,
  moveDimension,
  moveOption,
  removeOption,
  setColourBy,
  TYPE_LABELS,
  updateDimension,
  updateOption,
} from './model'

type Props = { manifest: VaultManifest }

function OptionRow({ manifest, dim, option }: Props & { dim: Dimension; option: DimensionOption }) {
  const edit = (patch: Partial<DimensionOption>) =>
    void apply(updateOption(manifest, dim.id, option.id, patch))
  const others = dim.options.filter((o) => o.id !== option.id)
  return (
    <li className="setup-option">
      <div className="setup-row">
        <input
          type="color"
          aria-label={`Colour of ${option.label}`}
          value={option.colour ?? '#3451c6'}
          onChange={(e) => edit({ colour: e.target.value })}
        />
        <Field
          className="setup-grow"
          label={`Name of option ${option.label}`}
          value={option.label}
          onCommit={(label) => edit({ label })}
          onKeyDown={(e) => {
            if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
              e.preventDefault()
              void apply(moveOption(manifest, dim.id, option.id, e.key === 'ArrowUp' ? -1 : 1))
            }
          }}
        />
        {others.length > 0 && (
          <select
            aria-label={`Merge ${option.label} into`}
            value=""
            onChange={(e) => {
              const into = others.find((o) => o.id === e.target.value)!
              void apply(
                removeOption(manifest, dim.id, option.id, into.id),
                `Merged ${option.label} into ${into.label}`,
              )
            }}
          >
            <option value="">Merge into…</option>
            {others.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        )}
        <Button
          aria-label={`Remove ${option.label}`}
          onClick={() =>
            void apply(
              removeOption(manifest, dim.id, option.id),
              `Removed ${option.label}; its values were cleared`,
            )
          }
        >
          Remove
        </Button>
      </div>
      <details>
        <summary>Codebook</summary>
        <Field
          multiline
          optional
          label={`Definition of ${option.label}`}
          placeholder="Definition: what this value means"
          value={option.definition ?? ''}
          onCommit={(definition) => edit({ definition: definition || undefined })}
        />
        <Field
          multiline
          optional
          label={`Include rule of ${option.label}`}
          placeholder="Include when… (so coding stays consistent)"
          value={option.includeRule ?? ''}
          onCommit={(includeRule) => edit({ includeRule: includeRule || undefined })}
        />
      </details>
    </li>
  )
}

function DimensionCard({
  manifest,
  dim,
  index,
  count,
}: Props & { dim: Dimension; index: number; count: number }) {
  const [draft, setDraft] = useState('')
  const edit = (patch: Partial<Dimension>) => void apply(updateDimension(manifest, dim.id, patch))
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
    <li className="setup-card">
      <div className="setup-row">
        <Field
          className="setup-grow"
          label={`Name of dimension ${dim.name}`}
          value={dim.name}
          onCommit={(name) => edit({ name })}
        />
        <select
          aria-label={`Type of ${dim.name}`}
          value={dim.type}
          onChange={(e) => void retype(e.target.value as DimensionType)}
        >
          {Object.entries(TYPE_LABELS).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </select>
        <Button
          aria-label={`Move ${dim.name} up`}
          disabled={index === 0}
          onClick={() => void apply(moveDimension(manifest, dim.id, -1))}
        >
          ↑
        </Button>
        <Button
          aria-label={`Move ${dim.name} down`}
          disabled={index === count - 1}
          onClick={() => void apply(moveDimension(manifest, dim.id, 1))}
        >
          ↓
        </Button>
        <Button
          aria-label={`Delete ${dim.name}`}
          onClick={() => void remove()}
        >
          Delete
        </Button>
      </div>
      <Field
        optional
        label={`Description of ${dim.name}`}
        placeholder="What does this dimension capture?"
        value={dim.description ?? ''}
        onCommit={(description) => edit({ description: description || undefined })}
      />
      {CHOICE_TYPES.includes(dim.type) && (
        <>
          <label className="setup-check">
            <input
              type="checkbox"
              checked={!!dim.colourByDefault}
              onChange={(e) =>
                void apply(setColourBy(manifest, dim.projectId, e.target.checked ? dim.id : null))
              }
            />
            Colour papers by this dimension
          </label>
          <ul className="setup-rows">
            {dim.options.map((o) => (
              <OptionRow key={o.id} manifest={manifest} dim={dim} option={o} />
            ))}
          </ul>
          <form
            className="setup-row"
            onSubmit={(e) => {
              e.preventDefault()
              const label = draft.trim()
              if (!label) return
              setDraft('')
              void apply(addOption(manifest, dim.id, label))
            }}
          >
            <input
              className="setup-grow"
              aria-label={`New option for ${dim.name}`}
              placeholder="Add an option…"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <Button type="submit" disabled={!draft.trim()}>
              Add
            </Button>
          </form>
        </>
      )}
    </li>
  )
}

/** Dimensions of a project (the columns papers are coded on), with options and codebook fields. */
export function DimensionEditor({ manifest, projectId }: Props & { projectId: string }) {
  const dims = dimensionsOf(manifest, projectId)
  const [name, setName] = useState('')
  const [type, setType] = useState<DimensionType>('single')
  return (
    <section aria-labelledby="dim-h" className="setup-section">
      <h2 id="dim-h">Dimensions</h2>
      {dims.length === 0 && (
        <p className="setup-hint">
          A dimension is something you compare papers on, like methodology or dataset size. Its
          values become diamonds on the graph and columns in the table.
        </p>
      )}
      <ul className="setup-rows">
        {dims.map((d, i) => (
          <DimensionCard key={d.id} manifest={manifest} dim={d} index={i} count={dims.length} />
        ))}
      </ul>
      <form
        className="setup-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          setName('')
          void apply(addDimension(manifest, projectId, name.trim(), type))
        }}
      >
        <input
          className="setup-grow"
          aria-label="New dimension name"
          placeholder="Add a dimension, e.g. Methodology…"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <select
          aria-label="New dimension type"
          value={type}
          onChange={(e) => setType(e.target.value as DimensionType)}
        >
          {Object.entries(TYPE_LABELS).map(([t, label]) => (
            <option key={t} value={t}>
              {label}
            </option>
          ))}
        </select>
        <Button type="submit" disabled={!name.trim()}>
          Add
        </Button>
      </form>
    </section>
  )
}
