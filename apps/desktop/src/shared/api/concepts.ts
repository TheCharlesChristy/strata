import type { Concept } from '@strata/core'
import { flag, type CommandsOf, type Methods } from './util'

export const CONCEPT_COMMANDS = ['addConcept'] as const

export type ConceptsApi = CommandsOf<typeof CONCEPT_COMMANDS> & {
  list(projectId: string): Promise<Concept[]>
}

export const conceptsMethods: Methods<ConceptsApi> = { ...flag(CONCEPT_COMMANDS), list: true }
