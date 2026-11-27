import { createManifest, type VaultManifest } from '../vault/manifest'
import { Vault } from '../vault/vault'
import type { Paper } from '../model/types'
import { MemoryFs } from './memfs'

/** Fictional sample library: one project, two RQs, a single-choice and a multi-choice dimension. */
export function sampleManifest(): VaultManifest {
  return {
    ...createManifest('Test library', new Date('2026-01-01T00:00:00Z')),
    projects: [{ id: 'p1', title: 'Graph tooling review' }],
    researchQuestions: [
      {
        id: 'rq1',
        projectId: 'p1',
        code: 'RQ1',
        text: 'How are graphs used?',
        kind: 'question',
        order: 0,
      },
      {
        id: 'rq2',
        projectId: 'p1',
        code: 'RQ2',
        text: 'What breaks at scale?',
        kind: 'question',
        order: 1,
      },
    ],
    dimensions: [
      {
        id: 'method',
        projectId: 'p1',
        name: 'Methodology',
        type: 'single',
        order: 0,
        colourByDefault: true,
        options: [
          { id: 'case', label: 'Case study', colour: '#3451C6' },
          { id: 'survey', label: 'Survey', colour: '#D9480F' },
        ],
      },
      {
        id: 'tags',
        projectId: 'p1',
        name: 'Topics',
        type: 'multi',
        order: 1,
        options: [
          { id: 'viz', label: 'Visualisation' },
          { id: 'perf', label: 'Performance' },
        ],
      },
    ],
  }
}

export const samplePaper = (
  over: Partial<Paper> = {},
): Omit<Paper, 'id' | 'addedAt' | 'projects' | 'notes'> => ({
  title: 'The Graph of Small Worlds',
  authors: [{ family: 'Okafor', given: 'Ada' }],
  year: 2021,
  doi: '10.0000/example.1',
  abstract: 'We study how researchers navigate dense citation graphs.',
  ...over,
})

export async function openTestVault(manifest = sampleManifest()) {
  const fs = new MemoryFs()
  await fs.writeText('strata.json', JSON.stringify(manifest))
  const vault = await Vault.open(fs, { scheduleFlush: () => {} })
  return { fs, vault }
}
