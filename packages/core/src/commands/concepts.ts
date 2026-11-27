import type { Concept } from '../model/types'
import type { CommandContext } from './context'

export function conceptCommands(ctx: CommandContext) {
  return {
    async addConcept(projectId: string, title: string, body = ''): Promise<string> {
      const concept: Concept = {
        id: await ctx.freeId('concept', title),
        projectId,
        title,
        createdAt: ctx.now(),
        body,
      }
      await ctx.create('concept', concept, 'Add concept')
      return concept.id
    },
  }
}
