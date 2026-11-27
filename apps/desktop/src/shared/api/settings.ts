import type { Methods } from './util'

export const CITATION_STYLES = [
  { id: 'apa', label: 'APA 7' },
  { id: 'harvard', label: 'Harvard' },
  { id: 'vancouver', label: 'Vancouver' },
] as const

export type CitationStyle = (typeof CITATION_STYLES)[number]['id']

export interface Settings {
  /** Sent to OpenAlex/Unpaywall "polite pool" requests. Never hardcoded. */
  contactEmail: string
  /** Format used when copying a reference to the clipboard. */
  citationStyle: CitationStyle
}

export interface SettingsApi {
  get(): Promise<Settings>
  set(patch: Partial<Settings>): Promise<Settings>
}

export const settingsMethods: Methods<SettingsApi> = { get: true, set: true }
