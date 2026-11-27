import type { Methods } from './util'

export interface Settings {
  /** Sent to OpenAlex/Unpaywall "polite pool" requests. Never hardcoded. */
  contactEmail: string
}

export interface SettingsApi {
  get(): Promise<Settings>
  set(patch: Partial<Settings>): Promise<Settings>
}

export const settingsMethods: Methods<SettingsApi> = { get: true, set: true }
