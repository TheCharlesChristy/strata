import type { Claim, EvidenceLink } from '../model/types'
import type { CommandContext } from './context'

export function claimCommands(ctx: CommandContext) {
  return {
    /** Returns the new claim's id (its file name). */
    async addClaim(
      projectId: string,
      text: string,
      options: { rqIds?: string[]; createdFrom?: Claim['createdFrom'] } = {},
    ): Promise<string> {
      const claim: Claim = {
        id: await ctx.freeId('claim', text),
        projectId,
        text,
        rqIds: options.rqIds ?? [],
        createdFrom: options.createdFrom ?? 'manual',
        createdAt: ctx.now(),
        evidence: [],
        discussion: '',
      }
      await ctx.create('claim', claim, 'Add claim')
      return claim.id
    },

    editClaim: (id: string, patch: Partial<Pick<Claim, 'text' | 'rqIds' | 'discussion'>>) =>
      ctx.edit('claim', id, 'Edit claim', (c) => Object.assign(c, patch)),

    archiveClaim: (id: string, archived = true) =>
      ctx.edit('claim', id, archived ? 'Archive claim' : 'Restore claim', (c) => {
        c.archived = archived || undefined
      }),

    /** One link per paper and claim: linking again replaces the type, quote and page. */
    linkEvidence: (claimId: string, link: EvidenceLink) =>
      ctx.edit('claim', claimId, `Paper ${link.type} claim`, (c) => {
        c.evidence = [...c.evidence.filter((e) => e.paper !== link.paper), link]
      }),

    unlinkEvidence: (claimId: string, paperId: string) =>
      ctx.edit('claim', claimId, 'Remove evidence', (c) => {
        c.evidence = c.evidence.filter((e) => e.paper !== paperId)
      }),
  }
}
