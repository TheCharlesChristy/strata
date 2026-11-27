import type { DimensionValue, Paper } from '../model/types'
import type { VaultManifest } from '../vault/manifest'
import type { CommandContext } from './context'
import { applyChanges, diff, type Change } from './patch'

/** Moves the coded values `from` (option ids) of a dimension to option `to`, or drops them when `to` is null. */
export interface OptionMigration {
  projectId: string
  dimensionId: string
  from: string[]
  to: string | null
}

/** Applies a migration to a copy of the paper; returns null when nothing changed. */
export function migratePaper(paper: Paper, m: OptionMigration): Paper | null {
  const values = paper.projects[m.projectId]?.values[m.dimensionId]
  if (!values?.some((v) => m.from.includes(String(v.value)))) return null
  const next: Paper = JSON.parse(JSON.stringify(paper))
  const moved: DimensionValue[] = values.flatMap((v) =>
    !m.from.includes(String(v.value)) ? [v] : m.to === null ? [] : [{ ...v, value: m.to }],
  )
  const unique = moved.filter((v, i) => moved.findIndex((o) => o.value === v.value) === i)
  const data = next.projects[m.projectId]!
  if (unique.length) data.values[m.dimensionId] = unique
  else delete data.values[m.dimensionId]
  return next
}

export function setupCommands(ctx: CommandContext) {
  return {
    /**
     * Replaces the manifest (projects, RQs, dimensions) and migrates paper values for merged or
     * removed options, as one undoable step.
     */
    async saveSetup(manifest: VaultManifest, migrations: OptionMigration[] = []): Promise<void> {
      const manifestChanges = diff(ctx.vault.manifest, manifest)
      const paperChanges: { id: string; changes: Change[] }[] = []
      if (migrations.length)
        for (const paper of await ctx.vault.readAll('paper')) {
          const after = migrations.reduce<Paper>((p, m) => migratePaper(p, m) ?? p, paper)
          if (after !== paper) paperChanges.push({ id: paper.id, changes: diff(paper, after) })
        }
      // Only the migrated values and changed manifest keys are written, so views, search logs and
      // edits saved after the setup change survive undo and redo.
      const run = (side: 'old' | 'new') => async () => {
        for (const { id, changes } of paperChanges)
          await ctx.vault.update('paper', id, (p) => applyChanges(p, changes, side))
        const next = JSON.parse(JSON.stringify(ctx.vault.manifest)) as VaultManifest
        applyChanges(next, manifestChanges, side)
        await ctx.vault.writeManifest(next)
      }
      await ctx.history.execute({ label: 'Edit project setup', do: run('new'), undo: run('old') })
    },
  }
}
