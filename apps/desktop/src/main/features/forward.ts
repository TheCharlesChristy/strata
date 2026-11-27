import type { Commands } from '@strata/core'
import { session } from './vault/session'

/** Handlers that call the named commands of whichever vault is open when the request arrives. */
export const forward = <K extends keyof Commands>(...names: K[]): Pick<Commands, K> =>
  Object.fromEntries(
    names.map((n) => [
      n,
      (...args: unknown[]) => (session().commands[n] as (...a: unknown[]) => unknown)(...args),
    ]),
  ) as Pick<Commands, K>
