#!/usr/bin/env node
// Generates a fictional vault for stress-testing the graph: node scripts/gen-vault.mjs <folder> [papers=1000]
// Everything is invented (word lists + a seeded random generator); output is deterministic.
// Open the folder in Strata ("Open vault"), then pan/zoom/switch lenses: layout runs in a worker,
// so the UI thread should keep painting while the nodes settle.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'

const [dir, count = '1000'] = process.argv.slice(2)
if (!dir) {
  process.stderr.write('usage: gen-vault.mjs <folder> [papers]\n')
  process.exit(1)
}
const total = Number(count)

let seed = 20260101
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
const pick = (list) => list[Math.floor(rand() * list.length)]

const topics = [
  'lattice',
  'harbour',
  'orchard',
  'signal',
  'canopy',
  'ledger',
  'compass',
  'meadow',
  'kiln',
  'tundra',
]
const nouns = [
  'models',
  'surveys',
  'patterns',
  'methods',
  'systems',
  'trials',
  'archives',
  'networks',
]
const surnames = [
  'Alder',
  'Birch',
  'Cedar',
  'Dunmore',
  'Elm',
  'Fenwick',
  'Garrow',
  'Hale',
  'Iveson',
  'Jarrow',
]
const statuses = ['to-read', 'reading', 'read']

const rqs = Array.from({ length: 8 }, (_, i) => ({
  id: `rq${i + 1}`,
  projectId: 'p1',
  code: `RQ${i + 1}`,
  text: `How do ${topics[i]} ${pick(nouns)} behave at scale?`,
  kind: 'question',
  order: i,
}))
const methods = ['Case study', 'Survey', 'Experiment', 'Simulation', 'Review']
const manifest = {
  version: 1,
  name: 'Synthetic 1k',
  createdAt: '2026-01-01T00:00:00.000Z',
  projects: [{ id: 'p1', title: 'Synthetic literature review' }],
  researchQuestions: rqs,
  dimensions: [
    {
      id: 'method',
      projectId: 'p1',
      name: 'Methodology',
      type: 'single',
      order: 0,
      colourByDefault: true,
      options: methods.map((m) => ({ id: m.toLowerCase().replace(' ', '-'), label: m })),
    },
  ],
  savedViews: [],
  searchLogs: [],
  settings: { activeProjectId: 'p1' },
}

const write = (rel, data, body = '') =>
  writeFileSync(
    join(dir, rel),
    `---\n${JSON.stringify(data, null, 2)}\n---\n${body ? `\n${body}\n` : ''}`,
  )

for (const sub of ['papers', 'claims', 'concepts', '.strata'])
  mkdirSync(join(dir, sub), { recursive: true })
writeFileSync(join(dir, 'strata.json'), JSON.stringify(manifest, null, 2))

const ids = []
for (let i = 0; i < total; i++) {
  const surname = pick(surnames)
  const year = 1995 + Math.floor(rand() * 31)
  const id = `${surname.toLowerCase()}${year}p${i}`
  ids.push(id)
  const links = new Set()
  links.add(rqs[Math.floor(rand() * rqs.length)].id)
  if (rand() < 0.25) links.add(rqs[Math.floor(rand() * rqs.length)].id)
  const method = pick(methods).toLowerCase().replace(' ', '-')
  write(`papers/${id}.md`, {
    title: `${pick(topics)} ${pick(nouns)} in ${pick(topics)} settings (${i})`,
    authors: [{ family: surname }],
    year,
    addedAt: '2026-01-01T00:00:00.000Z',
    cites: i > 10 && rand() < 0.4 ? [ids[Math.floor(rand() * i)]] : [],
    projects: {
      p1: {
        status: pick(statuses),
        rqs: [...links].map((rq) => ({ rq, relevance: pick(['high', 'medium', 'low']) })),
        values: { method: [{ value: method }] },
      },
    },
  })
}

for (let i = 0; i < Math.min(40, total); i++) {
  const supporters = ids.filter(() => rand() < 4 / total)
  write(`claims/claim-${i}.md`, {
    projectId: 'p1',
    text: `Claim ${i}: ${pick(topics)} ${pick(nouns)} scale sub-linearly`,
    rqIds: [rqs[i % rqs.length].id],
    createdFrom: 'manual',
    createdAt: '2026-01-01T00:00:00.000Z',
    evidence: supporters.map((paper) => ({
      paper,
      type: pick(['supports', 'supports', 'opposes', 'qualifies']),
    })),
  })
}
for (let i = 0; i < Math.min(15, total); i++)
  write(
    `concepts/concept-${i}.md`,
    { projectId: 'p1', title: `Concept ${i}`, createdAt: '2026-01-01T00:00:00.000Z' },
    `See [[claim-${i}]].`,
  )

process.stdout.write(`Wrote ${total} papers, 8 RQs, 40 claims and 15 concepts to ${dir}\n`)
