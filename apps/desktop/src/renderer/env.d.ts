/// <reference types="vite/client" />
import type { StrataApi, StrataEvents } from '@shared/api'

declare global {
  interface Window {
    strata: StrataApi & StrataEvents
  }
}
