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

/** How Claude Desktop / Claude Code can start the Strata connector for the open vault. */
export interface ConnectorInfo {
  /** Absolute path of the connector script, or null when it has not been built yet. */
  script: string | null
  /** Program that runs the script: `node` in the repo, Strata itself (as plain Node) when installed. */
  command: string
  /** Environment the command needs (ELECTRON_RUN_AS_NODE for the installed app). */
  env: Record<string, string>
  /** Folder of the open vault, or null when none is open. */
  vault: string | null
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
  /**
   * Proposes values for the project's dimensions the paper has no value for yet and stores them on
   * the paper as pending suggestions (no value changes); returns how many were added.
   */
  suggestValues(paperId: string, projectId: string): Promise<AiResult<number>>
  /** Removes one pending suggestion (by `suggestionKey`), after it was accepted or dismissed. */
  dismissSuggestion(paperId: string, key: string): Promise<void>
  /** Where the connector lives, for the setup instructions in Settings. */
  connector(): Promise<ConnectorInfo>
}

export const aiMethods: Methods<AiApi> = {
  status: true,
  configure: true,
  setKey: true,
  test: true,
  summarise: true,
  suggestValues: true,
  dismissSuggestion: true,
  connector: true,
}
