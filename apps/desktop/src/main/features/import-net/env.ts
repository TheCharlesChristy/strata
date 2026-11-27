import type { NetEnv } from '@strata/core'

/** Adapts Node's fetch to core's NetEnv; a timeout surfaces as a "TimeoutError" rejection. */
export const nodeNetEnv: NetEnv = {
  fetch: (url, { timeoutMs }) =>
    process.env['STRATA_E2E_PICK'] // e2e only: no real network
      ? Promise.reject(new Error('offline (e2e)'))
      : fetch(url, { signal: AbortSignal.timeout(timeoutMs) }),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: () => Date.now(),
}
