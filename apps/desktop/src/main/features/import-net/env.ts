import type { NetEnv } from '@strata/core'

/** Adapts Node's fetch to core's NetEnv; a timeout surfaces as a "TimeoutError" rejection. */
export const nodeNetEnv: NetEnv = {
  fetch: (url, { timeoutMs }) => fetch(url, { signal: AbortSignal.timeout(timeoutMs) }),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: () => Date.now(),
}
