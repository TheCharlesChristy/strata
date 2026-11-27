import type { Methods } from './util'

/** Models the user can choose; Claude Opus 5.5 is the default. */
export const AI_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', hint: 'Best quality' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', hint: 'Faster, cheaper' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', hint: 'Fastest, cheapest' },
] as const

export type AiModel = (typeof AI_MODELS)[number]['id']

export interface AiStatus {
  /** AI features are off until the user turns them on. */
  enabled: boolean
  /** An API key is stored (the key itself never leaves the main process). */
  hasKey: boolean
  model: AiModel
  /** False when the OS offers no proper keychain, so the key is only obfuscated on disk. */
  secureStorage: boolean
}

/** A suggested dimension value, waiting for the user to accept, edit or reject it. */
export interface ValueSuggestion {
  dimensionId: string
  /** Option id for choice dimensions, otherwise the literal value. */
  value: string | number | boolean
  /** Human-readable value (option label, or the value itself). */
  label: string
  /** Short passage from the paper that supports the value. */
  quote: string
  page?: number
  /** One sentence on why this value fits. */
  reason: string
}

export type AiResult<T> = { ok: true; value: T } | { ok: false; message: string }

export interface AiApi {
  status(): Promise<AiStatus>
  configure(patch: { enabled?: boolean; model?: AiModel }): Promise<AiStatus>
  /** Stores (or with null, removes) the user's Anthropic API key, encrypted with the OS keychain. */
  setKey(key: string | null): Promise<AiStatus>
  /** A tiny request to check the key works. */
  test(): Promise<AiResult<null>>
  /** Writes a short summary into the paper's separate AI summary (not its notes). */
  summarise(paperId: string): Promise<AiResult<string>>
  /** Proposes values for the project's dimensions the paper has no value for yet. Nothing is saved. */
  suggestValues(paperId: string, projectId: string): Promise<AiResult<ValueSuggestion[]>>
}

export const aiMethods: Methods<AiApi> = {
  status: true,
  configure: true,
  setKey: true,
  test: true,
  summarise: true,
  suggestValues: true,
}
