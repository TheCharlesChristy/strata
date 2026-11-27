import type { Claim } from '@strata/core'
import { flag, type CommandsOf, type Methods } from './util'

export const CLAIM_COMMANDS = [
  'addClaim',
  'editClaim',
  'archiveClaim',
  'linkEvidence',
  'unlinkEvidence',
] as const

export type ClaimsApi = CommandsOf<typeof CLAIM_COMMANDS> & {
  list(projectId: string): Promise<Claim[]>
}

export const claimsMethods: Methods<ClaimsApi> = { ...flag(CLAIM_COMMANDS), list: true }
