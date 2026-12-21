import { useState } from 'react'
import type {
  Dimension,
  DimensionOption,
  DimensionType,
  PaperProjectData,
  VaultManifest,
} from '@strata/core'
import { Icon } from '@strata/ui'
import { Menu } from '../../lib/Menu'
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
    <li className="option">
      <div className="row">
        <input
          type="color"
          className="swatch"
          aria-label={`Colour of ${option.label}`}
          value={option.colour ?? '#3451c6'}
          onChange={(e) => edit({ colour: e.target.value })}
        />
        <Field
          className="grow"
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
        <Menu
          label={<Icon name="more" />}
          chevron={false}
          title={`More for ${option.label}`}
          align="end"
        >
          {(close) => (
            <>
              {others.length > 0 && (
                <div className="menu-group">
                  <span>Merge into</span>
                  <select
                    aria-label={`Merge ${option.label} into`}
                    value=""
                    onChange={(e) => {
                      const into = others.find((o) => o.id === e.target.value)!
                      close()
                      void apply(
                        removeOption(manifest, dim.id, option.id, into.id),
                        `Merged ${option.label} into ${into.label}`,
                      )
                    }}
                  >
                    <option value="">Choose…</option>
                    {others.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <button
                className="menu-item danger"
                onClick={() => {
                  close()
                  void apply(
                    removeOption(manifest, dim.id, option.id),
                    `Removed ${option.label}; its values were cleared`,
                  )
                }}
              >
                Remove
              </button>
            </>
          )}
        </Menu>
      </div>
      <details className="codebook">
        <summary>Definition</summary>
        <Field
          multiline
          optional
          label={`Definition of ${option.label}`}
          placeholder="What this value means"
          value={option.definition ?? ''}
          onCommit={(definition) => edit({ definition: definition || undefined })}
        />
        <Field
          multiline
          optional
          label={`Include rule of ${option.label}`}
          placeholder="Include when… (keeps coding consistent)"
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
    <li className="card">
      <div className="row">
        <Field
          className="grow dim-name"
          label={`Name of dimension ${dim.name}`}
          value={dim.name}
          onCommit={(name) => edit({ name })}
        />
        <TypeSelect
          label={`Type of ${dim.name}`}
          value={dim.type}
          onChange={(t) => void retype(t)}
        />
        <Menu
          label={<Icon name="more" />}
          chevron={false}
          title={`More for ${dim.name}`}
          align="end"
        >
          {(close) => (
            <>
              {CHOICE_TYPES.includes(dim.type) && (
                <label className="menu-check">
                  <input
                    type="checkbox"
                    checked={!!dim.colourByDefault}
                    onChange={(e) =>
                      void apply(
                        setColourBy(manifest, dim.projectId, e.target.checked ? dim.id : null),
                      )
                    }
                  />
                  Colour papers by this
                </label>
              )}
              <button
                className="menu-item"
                disabled={index === 0}
                onClick={() => (void apply(moveDimension(manifest, dim.id, -1)), close())}
              >
                Move up
              </button>
              <button
                className="menu-item"
                disabled={index === count - 1}
                onClick={() => (void apply(moveDimension(manifest, dim.id, 1)), close())}
              >
                Move down
              </button>
              <hr />
              <button
                className="menu-item danger"
                onClick={() => {
                  close()
                  void remove()
                }}
              >
                Delete
              </button>
            </>
          )}
        </Menu>
      </div>
      <p className="hint">{TYPE_HINTS[dim.type]}</p>
      {CHOICE_TYPES.includes(dim.type) && (
        <>
          <ul className="rows">
            {dim.options.map((o) => (
              <OptionRow key={o.id} manifest={manifest} dim={dim} option={o} />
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

/** What each value type means, shown under the card title. */
const TYPE_HINTS: Record<DimensionType, string> = {
  single: 'Each paper gets one option. Options become diamonds on the map.',
  multi: 'A paper can have several options, e.g. evaluation metrics.',
  text: 'A short free-text value, e.g. the dataset name.',
  longtext: 'Longer notes, shown in the side panel and the papers list.',
  number: 'A number, e.g. sample size.',
  yesno: 'Yes or no, e.g. “Open-source artefact?”.',
  quality: 'A quality or confidence rating for the paper.',
}

function TypeSelect({
  label,
  value,
  onChange,
}: {
  label: string
  value: DimensionType
  onChange(type: DimensionType): void
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as DimensionType)}
    >
      {Object.entries(TYPE_LABELS).map(([t, l]) => (
        <option key={t} value={t}>
          {l}
        </option>
      ))}
    </select>
  )
}

/** Categories of a project: the things you compare papers on, each with its options. */
export function DimensionEditor({ manifest, projectId }: Props & { projectId: string }) {
  const dims = dimensionsOf(manifest, projectId)
  const [name, setName] = useState('')
  const [type, setType] = useState<DimensionType>('single')
  return (
    <section aria-labelledby="dim-h" className="block">
      <h2 id="dim-h">Categories</h2>
      <p className="block-hint">
        Something you compare papers on, like method or dataset. Each one becomes a column in the
        papers list and, for choices, groups on the map. Optional.
      </p>
      <ul className="rows">
        {dims.map((d, i) => (
          <DimensionCard key={d.id} manifest={manifest} dim={d} index={i} count={dims.length} />
        ))}
      </ul>
      <form
        className="add-row"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          setName('')
          void apply(addDimension(manifest, projectId, name.trim(), type))
        }}
      >
        <input
          aria-label="New dimension name"
          placeholder={dims.length ? 'Add another category' : 'e.g. Methodology'}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TypeSelect label="New dimension type" value={type} onChange={setType} />
        <button className="btn" type="submit" disabled={!name.trim()}>
          Add
        </button>
      </form>
    </section>
  )
}
