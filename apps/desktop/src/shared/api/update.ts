import type { Methods } from './util'

/** How this copy of Strata was installed, which decides how an update is put in place. */
export type InstallKind = 'deb' | 'appimage' | 'source'

export interface UpdateInfo {
  /** The running version, e.g. 0.2.0. */
  current: string
  /** The newest released version, or null when the check failed. */
  latest: string | null
  available: boolean
  installKind: InstallKind
  /** The release page, to read what changed. */
  url: string | null
  /** Why the check failed, in plain words; null when it worked. */
  error: string | null
}

export interface InstallResult {
  ok: boolean
  message: string
  /** True when Strata must restart to run the new version. */
  restart: boolean
}

export interface UpdateApi {
  /** `auto`: the quiet check at start-up, which skips copies run from source. */
  check(auto?: boolean): Promise<UpdateInfo>
  /** Downloads the newest release and installs it (asks for the system password for a .deb). */
  install(): Promise<InstallResult>
  /** Quits and starts the (new) app again. */
  restart(): Promise<void>
}

export const updateMethods: Methods<UpdateApi> = { check: true, install: true, restart: true }
