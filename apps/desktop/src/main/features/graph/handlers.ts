import type { StrataApi } from '../../../shared/api'

export const graph: StrataApi['graph'] = { get: async () => ({ nodes: [], edges: [] }) }
