import type { SearchHit } from '@strata/core'
import type { Methods } from './util'

export interface SearchApi {
  query(text: string, limit?: number): Promise<SearchHit[]>
}

export const searchMethods: Methods<SearchApi> = { query: true }
