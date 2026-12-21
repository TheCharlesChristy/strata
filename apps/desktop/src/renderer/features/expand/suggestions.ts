import { ghostLayer, type Direction, type GhostPaper } from '@strata/core'
import { mutate } from '../../lib/mutate'
import { createStore } from '../../lib/store'
import { addGhosts, clearGhosts } from '../../stores/graph'
import { getSelection, selectNodes } from '../../stores/selection'
import { toast } from '../../toasts/toasts'

interface Suggestion {
  ghost: GhostPaper
  direction: Direction
}

/** What is currently drawn as ghosts, with the reasons the graph nodes cannot carry. */
export const suggestions = createStore<readonly Suggestion[]>([])
/** Shown while a lookup is running. */
export const busy = createStore<string | null>(null)

const message = (err: unknown) => (err instanceof Error ? err.message : String(err))

/** Redraws the ghost layer from `suggestions` (the graph store can only add or clear all). */
function draw(): void {
  clearGhosts()
  for (const direction of ['references', 'citedBy'] as const)
    addGhosts(
      ghostLayer(
        suggestions
          .get()
          .filter((s) => s.direction === direction)
          .map((s) => s.ghost),
        direction,
      ),
    )
}

export function clearSuggestions(): void {
  suggestions.set([])
  clearGhosts()
}

/** Looks up a library paper's references or citing papers and shows them as ghost nodes. */
export async function expandPaper(nodeId: string | undefined, direction: Direction) {
  const { projectId } = getSelection()
  if (!nodeId?.startsWith('paper:') || !projectId)
    return toast('Select a paper in your project first')
  busy.set(direction === 'references' ? 'Looking up references…' : 'Looking up citing papers…')
  try {
    const found = await window.strata.ghosts.expand(
      projectId,
      nodeId.slice('paper:'.length),
      direction,
    )
    suggestions.set((list) => [
      ...list.filter((s) => !found.some((g) => g.id === s.ghost.id)),
      ...found.map((ghost) => ({ ghost, direction })),
    ])
    draw()
    toast(
      found.length
        ? `${found.length} suggested papers shown as dashed nodes`
        : 'No new papers found',
      found.length ? { label: 'Clear', run: clearSuggestions } : undefined,
    )
  } catch (err) {
    toast(`Could not look up citations: ${message(err)}`)
  } finally {
    busy.set(null)
  }
}

/** Adds a suggestion to the project's inbox (undoable); it leaves the ghost layer. */
export async function addToInbox(ghostId: string) {
  const { projectId } = getSelection()
  if (!projectId) return
  try {
    await mutate('Add suggested paper to inbox', () =>
      window.strata.ghosts.addToInbox(projectId, ghostId),
    )
    suggestions.set((list) => list.filter((s) => s.ghost.id !== ghostId))
    draw()
    selectNodes([])
    toast('Added to your papers, ready to review')
  } catch (err) {
    toast(`Could not add the paper: ${message(err)}`)
  }
}
