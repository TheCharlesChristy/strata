import { describe, expect, it } from 'vitest'
import { createManifest } from './manifest'
import { exportProjectData } from './export'
import type { Paper } from '../model/types'

const manifest = {
  ...createManifest('Lab', new Date(0)),
  projects: [{ id: 'p', title: 'P' }],
  dimensions: [
    {
      id: 'm',
      projectId: 'p',
      name: 'Method',
      type: 'single' as const,
      order: 0,
      options: [{ id: 'rct', label: 'RCT, blind' }],
    },
  ],
}
const paper = (id: string, projects: Paper['projects']): Paper => ({
  id,
  title: 'A "quoted" title',
  authors: [{ family: 'Okoye', given: 'Ada' }],
  addedAt: '',
  projects,
  notes: '',
})

describe('exportProjectData', () => {
  const papers = [
    paper('a', { p: { status: 'read', rqs: [], values: { m: [{ value: 'rct' }] } } }),
    paper('b', {}),
  ]
  it('writes only the project papers to CSV with escaped cells and option labels', () => {
    const csv = exportProjectData(manifest, 'p', papers, [], 'csv').trim().split('\n')
    expect(csv).toHaveLength(2)
    expect(csv[1]).toBe('a,"A ""quoted"" title","Okoye, Ada",,,,read,"RCT, blind"')
  })
  it('writes JSON and rejects unknown projects', () => {
    expect(JSON.parse(exportProjectData(manifest, 'p', papers, [], 'json')).papers).toHaveLength(1)
    expect(() => exportProjectData(manifest, 'x', papers, [], 'json')).toThrow()
  })
})
