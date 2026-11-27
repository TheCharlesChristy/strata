import type { DimensionValue, Paper } from '../model/types'
import type { VaultManifest } from '../vault/manifest'
import type { CommandContext } from './context'

/**
 * Moves the coded values `from` (option ids) of a dimension to option `to`, or drops them when `to`
 * is null. `from: 'all'` matches every value, for a dimension that is deleted or changes type.
 */
export interface OptionMigration {
  projectId: string
  dimensionId: string
  from: string[] | 'all'
  to: string | null
}

/** Applies a migration to a copy of the paper; returns null when nothing changed. */
export function migratePaper(paper: Paper, m: OptionMigration): Paper | null {
  const values = paper.projects[m.projectId]?.values[m.dimensionId]
  const hit = (v: DimensionValue) => m.from === 'all' || m.from.includes(String(v.value))
  if (!values?.some(hit)) return null
  const next: Paper = JSON.parse(JSON.stringify(paper))
  const moved: DimensionValue[] = values.flatMap((v) =>
    !hit(v) ? [v] : m.to === null ? [] : [{ ...v, value: m.to }],
  )
  const unique = moved.filter((v, i) => moved.findIndex((o) => o.value === v.value) === i)
  const data = next.projects[m.projectId]!
  if (unique.length) data.values[m.dimensionId] = unique
  else delete data.values[m.dimensionId]
  return next
}

/** Research questions and projects removed from the manifest; papers drop their data for them. */
export interface Removed {
  rqs?: string[]
  projects?: string[]
}

/** Applies the migrations and drops data for removed questions and projects; null when nothing changed. */
export function migrateSetup(
  paper: Paper,
  migrations: OptionMigration[],
  removed: Removed,
): Paper | null {
  let next = migrations.reduce<Paper>((p, m) => migratePaper(p, m) ?? p, paper)
  const rqs = removed.rqs ?? []
  const projects = removed.projects ?? []
  const stale = Object.entries(next.projects).filter(
    ([id, d]) => projects.includes(id) || d.rqs.some((l) => rqs.includes(l.rq)),
  )
  if (!stale.length) return next === paper ? null : next
  if (next === paper) next = JSON.parse(JSON.stringify(paper)) as Paper
  for (const [id, data] of stale) {
    if (projects.includes(id)) delete next.projects[id]
    else next.projects[id]!.rqs = data.rqs.filter((l) => !rqs.includes(l.rq))
  }
  return next
}

export function setupCommands(ctx: CommandContext) {
  return {
    /**
     * Replaces the manifest (projects, RQs, dimensions), migrates paper values for merged or
     * removed options and drops data of deleted research questions and projects, as one undoable step.
     */
    async saveSetup(
      manifest: VaultManifest,
      migrations: OptionMigration[] = [],
      removed: Removed = {},
    ): Promise<void> {
      const before = ctx.vault.manifest
      const changes: { before: Paper; after: Paper }[] = []
      if (migrations.length || removed.rqs?.length || removed.projects?.length)
        for (const paper of await ctx.vault.readAll('paper')) {
          const after = migrateSetup(paper, migrations, removed)
          if (after) changes.push({ before: paper, after })
        }
      await ctx.history.execute({
        label: 'Edit project setup',
        do: async () => {
          for (const c of changes) await ctx.vault.write('paper', c.after)
          await ctx.vault.writeManifest(manifest)
        },
        undo: async () => {
          for (const c of changes) await ctx.vault.write('paper', c.before)
          await ctx.vault.writeManifest(before)
        },
      })
    },
  }
}
