import { safeStorage } from 'electron'
import type { AiModel, AiStatus } from '../../../shared/api'
import { readJson, writeJson } from '../../jsonStore'

const FILE = 'ai.json'

interface Stored {
  enabled: boolean
  model: AiModel
  /** The API key, encrypted with the OS keychain (base64). Never sent to the renderer. */
  key?: string
}

const DEFAULTS: Stored = { enabled: false, model: 'claude-opus-5-5' }

const read = async (): Promise<Stored> => ({
  ...DEFAULTS,
  ...(await readJson<Partial<Stored>>(FILE, {})),
})

/** On Linux without a keyring Electron falls back to a fixed password; say so instead of pretending. */
const secure = (): boolean =>
  safeStorage.isEncryptionAvailable() &&
  (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text')

/** Linux without a keyring: Electron's documented fallback, reported as not secure in the UI. */
function allowLinuxFallback(): void {
  if (process.platform === 'linux' && !safeStorage.isEncryptionAvailable())
    safeStorage.setUsePlainTextEncryption(true)
}

export async function status(): Promise<AiStatus> {
  const s = await read()
  return { enabled: s.enabled, hasKey: Boolean(s.key), model: s.model, secureStorage: secure() }
}

export async function configure(
  patch: Partial<Pick<Stored, 'enabled' | 'model'>>,
): Promise<AiStatus> {
  await writeJson(FILE, { ...(await read()), ...patch })
  return status()
}

export async function setKey(key: string | null): Promise<AiStatus> {
  const rest = await read()
  delete rest.key
  const trimmed = key?.trim()
  if (trimmed) allowLinuxFallback()
  if (trimmed && !safeStorage.isEncryptionAvailable())
    throw new Error('This system has no way to store the key encrypted, so it was not saved.')
  await writeJson(
    FILE,
    trimmed ? { ...rest, key: safeStorage.encryptString(trimmed).toString('base64') } : rest,
  )
  return status()
}

/** The decrypted key and chosen model, or null when AI is off or no key is stored. */
export async function credentials(): Promise<{ apiKey: string; model: AiModel } | null> {
  const s = await read()
  if (!s.enabled || !s.key) return null
  allowLinuxFallback()
  return { apiKey: safeStorage.decryptString(Buffer.from(s.key, 'base64')), model: s.model }
}
