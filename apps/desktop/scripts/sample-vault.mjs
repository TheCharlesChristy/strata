#!/usr/bin/env node
// Builds a realistic sample vault to explore Strata with: node scripts/sample-vault.mjs <folder> [--no-pdfs]
//
// The papers are REAL (26 papers on LLM-assisted code review). Their metadata and abstracts are
// fetched live from OpenAlex, and open-access arXiv PDFs are downloaded into attachments/ so the
// reader has something to open. Everything else is a worked example of a user's own research:
// the questions, dimensions, coding, notes, claims and concepts below were written for this sample
// from the papers' abstracts (evidence quotes are excerpts from those abstracts). Treat the coding
// as illustrative, not as a published dataset.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Buffer } from 'node:buffer'
import process from 'node:process'
import { setTimeout as sleep } from 'node:timers/promises'
/* global fetch */

const [dir, ...flags] = process.argv.slice(2)
if (!dir) {
  process.stderr.write('usage: sample-vault.mjs <folder> [--no-pdfs]\n')
  process.exit(1)
}
if (existsSync(dir) && readdirSync(dir).length > 0) {
  process.stderr.write(`${dir} is not empty; choose a new folder so nothing is overwritten.\n`)
  process.exit(1)
}
const withPdfs = !flags.includes('--no-pdfs')
const NOW = '2026-11-20T09:00:00.000Z'
const P = 'p1'

// ---------- Project structure ----------
const opt = (id, label, colour, definition, includeRule) => ({
  id,
  label,
  ...(colour && { colour }),
  ...(definition && { definition }),
  ...(includeRule && { includeRule }),
})
const manifest = {
  version: 1,
  name: 'Code review research',
  createdAt: NOW,
  projects: [
    {
      id: P,
      title: 'LLMs in code review',
      criteriaMd:
        'Include: peer-reviewed or arXiv papers that build, deploy or study LLM / pre-trained-model support for code review.\nExclude: code generation in general, education-only studies, opinion pieces.',
    },
  ],
  researchQuestions: [
    {
      id: 'rq1',
      projectId: P,
      code: 'RQ1',
      text: 'How are LLM-based techniques built to automate code review tasks?',
      kind: 'question',
      order: 0,
    },
    {
      id: 'rq2',
      projectId: P,
      code: 'RQ2',
      text: 'How do developers perceive and act on LLM-assisted code reviews?',
      kind: 'question',
      order: 1,
    },
    {
      id: 'rq3',
      projectId: P,
      code: 'RQ3',
      text: 'How is code review automation evaluated, and are the metrics trustworthy?',
      kind: 'question',
      order: 2,
    },
    {
      id: 'o1',
      projectId: P,
      code: 'O1',
      text: 'Produce a taxonomy of evaluation approaches for chapter 2',
      kind: 'objective',
      order: 3,
    },
  ],
  dimensions: [
    {
      id: 'method',
      projectId: P,
      name: 'Methodology',
      type: 'single',
      order: 0,
      colourByDefault: true,
      description: 'The main research method of the paper',
      options: [
        opt(
          'tech',
          'New technique',
          '#3451C6',
          'Proposes a model, tool or pipeline and evaluates it on a dataset.',
        ),
        opt(
          'cmp',
          'Empirical comparison',
          '#7048B6',
          'Compares existing models or set-ups without proposing a new one.',
        ),
        opt(
          'deploy',
          'Industrial deployment',
          '#D9480F',
          'Reports a tool deployed to real developers in a company.',
          'Include when real teams used it, even if a technique is also proposed.',
        ),
        opt(
          'qual',
          'Qualitative study',
          '#0B7A75',
          'Interviews, focus groups or manual analysis of artefacts.',
        ),
        opt(
          'field',
          'Field experiment',
          '#B7791F',
          'Intervention with real developers in their own setting.',
        ),
        opt(
          'ctrl',
          'Controlled experiment',
          '#8C2F5A',
          'Participants assigned to conditions under controlled tasks.',
        ),
        opt(
          'bench',
          'Benchmark / dataset',
          '#5C6066',
          'Main contribution is an evaluation benchmark, framework or curated dataset.',
        ),
      ],
    },
    {
      id: 'setting',
      projectId: P,
      name: 'Setting',
      type: 'single',
      order: 1,
      options: [opt('oss', 'Open source'), opt('ind', 'Industry')],
    },
    {
      id: 'task',
      projectId: P,
      name: 'Review task',
      type: 'multi',
      order: 2,
      options: [
        opt('gen', 'Comment generation'),
        opt('refine', 'Code refinement'),
        opt('quality', 'Quality estimation'),
        opt('security', 'Security review'),
        opt('practices', 'Best-practice checks'),
      ],
    },
    {
      id: 'approach',
      projectId: P,
      name: 'Model approach',
      type: 'single',
      order: 3,
      options: [
        opt('ptm', 'Pre-trained code model'),
        opt('ft', 'LLM fine-tuning'),
        opt('prompt', 'Prompting'),
        opt('agent', 'Multi-agent'),
        opt('hybrid', 'LLM + static analysis'),
      ],
    },
    {
      id: 'participants',
      projectId: P,
      name: 'Participants',
      type: 'number',
      order: 4,
      description: 'Developers or practitioners studied, where reported',
      options: [],
    },
  ],
  savedViews: [],
  searchLogs: [
    {
      id: 'search-1',
      projectId: P,
      source: 'OpenAlex',
      query: 'title: "code review" AND abstract: "language model", 2019–2026',
      runAt: NOW,
      hits: 516,
      imported: 26,
    },
  ],
  settings: { activeProjectId: P },
}

// ---------- Coding of each paper (OpenAlex id -> the user's coding) ----------
// s: status · rq: [rq, relevance] · m/set/ap: single choices · task: multi choice · n: participants
// q: evidence quotes for the methodology value · note: the user's notes · inbox: not triaged yet
const CODING = {
  W4308643152: {
    s: 'read',
    rq: [
      ['rq1', 'high'],
      ['rq3', 'medium'],
    ],
    m: 'tech',
    set: 'oss',
    task: ['quality', 'gen', 'refine'],
    ap: 'ptm',
    note: 'CodeReviewer: pre-trained model plus a multi-language dataset of real code changes and reviews. Most later papers use it as the baseline — worth a paragraph of its own in chapter 2.',
  },
  W4284709233: {
    s: 'read',
    rq: [['rq1', 'high']],
    m: 'tech',
    set: 'oss',
    task: ['refine'],
    ap: 'ptm',
    note: 'Follow-up to the 2021 paper, moving to pre-trained models and more realistic review scenarios.',
  },
  W3118272412: {
    s: 'read',
    rq: [['rq1', 'medium']],
    m: 'tech',
    set: 'oss',
    task: ['refine'],
    ap: 'ptm',
    note: 'Early two-sided framing: one model for the contributor, one for the reviewer. Good historical anchor.',
  },
  W4388212670: {
    s: 'read',
    rq: [['rq1', 'high']],
    m: 'tech',
    set: 'oss',
    task: ['quality', 'gen', 'refine'],
    ap: 'ft',
    note: 'Parameter-efficient fine-tuning of LLaMA. Relevant to the cost argument: under 1% of parameters trained.',
  },
  W4400520863: {
    s: 'read',
    rq: [
      ['rq1', 'high'],
      ['rq3', 'medium'],
    ],
    m: 'cmp',
    set: 'oss',
    task: ['refine'],
    ap: 'ft',
    note: 'Clear practical recommendation: fine-tune when data allows, otherwise few-shot without a persona. Uses exact match (EM) as the metric — see [[text-similarity-is-a-weak-metric]].',
  },
  W4404782782: {
    s: 'reading',
    rq: [['rq1', 'medium']],
    m: 'tech',
    task: ['security', 'practices', 'refine'],
    ap: 'agent',
  },
  W4390480971: {
    s: 'read',
    rq: [
      ['rq3', 'high'],
      ['rq1', 'low'],
    ],
    m: 'qual',
    set: 'oss',
    task: ['gen', 'refine'],
    note: 'Key paper for RQ3: looks at WHAT the models get right, not just how often. Their "removal of an empty line" example is a great illustration for the metrics discussion.',
  },
  W4396820906: { s: 'to-read', inbox: true },
  W4413360326: {
    s: 'read',
    rq: [
      ['rq2', 'high'],
      ['rq3', 'medium'],
    ],
    m: 'deploy',
    set: 'ind',
    task: ['gen'],
    ap: 'prompt',
    n: 238,
    q: '238 practitioners across ten projects had access to the tool.',
    note: 'Mixed result: most comments resolved, but PRs took longer to close. Check whether the closure-time increase is per project or overall.',
  },
  W4402533615: { s: 'reading', rq: [['rq1', 'medium']], m: 'tech', task: ['gen'], ap: 'ft' },
  W4398795735: {
    s: 'read',
    rq: [
      ['rq2', 'medium'],
      ['rq1', 'medium'],
    ],
    m: 'deploy',
    set: 'ind',
    task: ['practices'],
    note: 'AutoCommenter: best-practice enforcement at large scale. Lessons-learned section is useful for the discussion.',
  },
  W4399213445: {
    s: 'reading',
    rq: [
      ['rq1', 'medium'],
      ['rq2', 'low'],
    ],
    m: 'deploy',
    set: 'ind',
    task: ['refine'],
  },
  W4412703940: {
    s: 'reading',
    rq: [
      ['rq1', 'medium'],
      ['rq3', 'medium'],
    ],
    m: 'deploy',
    set: 'ind',
    task: ['gen', 'practices'],
    note: 'Introduces an "Outdated Rate" adoption metric — candidate for the evaluation taxonomy (O1).',
  },
  W4391377026: {
    s: 'read',
    rq: [
      ['rq1', 'medium'],
      ['rq3', 'medium'],
    ],
    m: 'cmp',
    task: ['security'],
    ap: 'prompt',
  },
  W4399667771: {
    s: 'read',
    rq: [['rq2', 'high']],
    m: 'qual',
    set: 'oss',
    ap: 'prompt',
    q: 'We manually analyze 229 review comments in 205 pull requests from 179 projects.',
  },
  W4411233858: {
    s: 'read',
    rq: [['rq2', 'high']],
    m: 'qual',
    n: 20,
    q: 'In this interview-based study (20 interviewees)',
    note: 'Trust and missing context limit adoption of LLM feedback. Pairs well with the accountability paper by the same first author.',
  },
  W4391631770: {
    s: 'to-read',
    rq: [['rq1', 'low']],
    m: 'tech',
    set: 'oss',
    task: ['gen'],
    ap: 'ptm',
  },
  W4411271588: { s: 'to-read', inbox: true },
  W4405543754: {
    s: 'reading',
    rq: [
      ['rq2', 'medium'],
      ['rq1', 'low'],
    ],
    m: 'qual',
    set: 'oss',
    task: ['gen'],
    ap: 'prompt',
  },
  W4411271723: {
    s: 'to-read',
    rq: [['rq3', 'medium']],
    m: 'tech',
    set: 'oss',
    task: ['gen'],
    ap: 'prompt',
  },
  W7123346758: {
    s: 'read',
    rq: [['rq2', 'high']],
    m: 'field',
    set: 'ind',
    task: ['gen'],
    ap: 'prompt',
    q: 'a field experiment with two LLM-assisted review prototypes',
    note: 'Developers preferred AI-led review for large or unfamiliar PRs. Hybrid proactive/on-demand design is a nice framing for the conclusion.',
  },
  W4412888458: { s: 'reading', rq: [['rq3', 'high']], m: 'bench', task: ['refine'] },
  W4409979239: { s: 'to-read', rq: [['rq3', 'high']], m: 'bench', set: 'oss', task: ['gen'] },
  W4411271494: { s: 'to-read', inbox: true },
  W4408028155: { s: 'to-read', rq: [['rq2', 'medium']], m: 'qual' },
  W4411552852: {
    s: 'read',
    rq: [
      ['rq2', 'high'],
      ['rq3', 'low'],
    ],
    m: 'ctrl',
    task: ['gen'],
    n: 29,
    q: 'We run a controlled experiment with 29 professional developers',
    note: 'Strongest evidence so far on how automated reviews change reviewer behaviour. Anchoring effect → see [[automation-bias]].',
  },
}

// ---------- The user's claims (evidence quotes are excerpts from the papers' abstracts) ----------
const CLAIMS = [
  {
    id: 'reviewers-anchor-on-llm-findings',
    text: 'Automated review comments steer where human reviewers look, rather than only adding findings.',
    rqIds: ['rq2'],
    evidence: [
      [
        'W4411552852',
        'supports',
        'Reviewers tend to focus on the code locations indicated by the LLM rather than searching for additional issues in other parts of the code.',
      ],
      [
        'W4411233858',
        'qualifies',
        'the LLM feedback adoption is constrained by trust and lack of context in the review.',
      ],
    ],
  },
  {
    id: 'llm-review-does-not-save-time',
    text: 'LLM-assisted review does not reliably save review time.',
    rqIds: ['rq2'],
    evidence: [
      [
        'W4413360326',
        'supports',
        'the overall average pull request closure duration increased from five hours 52 minutes to eight hours 20 minutes',
      ],
      ['W4411552852', 'supports', 'the automated support did not result in saved time'],
      [
        'W7123346758',
        'qualifies',
        'LLM-assisted reviews can reduce cognitive load and improve comprehension',
      ],
    ],
  },
  {
    id: 'text-similarity-is-a-weak-metric',
    text: 'Text-similarity metrics are a weak measure of the quality of generated reviews.',
    rqIds: ['rq3'],
    evidence: [
      [
        'W4409979239',
        'supports',
        'the weak correlation of text similarity with objectives like enhancing code quality and detecting defects',
      ],
      [
        'W4412888458',
        'supports',
        'relying on text matching metrics that provide limited insight into model failures',
      ],
      ['W4390480971', 'supports', 'leaving many open questions on the techniques’ capabilities'],
    ],
  },
  {
    id: 'noisy-review-data-limits-models',
    text: 'Noisy training data is a key limit on review comment generation.',
    rqIds: ['rq1', 'rq3'],
    evidence: [
      [
        'W4411271723',
        'supports',
        'these datasets contain a significant amount of noisy comments (e.g., vague or non-actionable feedback)',
      ],
      ['W4411271494', 'supports', 'Existing code review datasets are often noisy and unrefined'],
      [
        'W4391631770',
        'supports',
        'such techniques did not fully utilise quality reviews amongst the training data',
      ],
    ],
  },
  {
    id: 'developers-act-on-automated-comments',
    text: 'In industrial deployments developers act on most automated review comments.',
    rqIds: ['rq2'],
    evidence: [
      [
        'W4413360326',
        'supports',
        '73.8% of automated code review comments were labeled as resolved',
      ],
      [
        'W4399667771',
        'qualifies',
        'only 30.7% of responses to the answers provided by ChatGPT are negative',
      ],
    ],
  },
  {
    id: 'fine-tuning-beats-prompting',
    text: 'Fine-tuned LLMs outperform prompted LLMs for code review automation.',
    rqIds: ['rq1'],
    evidence: [
      [
        'W4400520863',
        'supports',
        'LLMs for code review automation should be fine-tuned to achieve the highest performance',
      ],
      [
        'W4388212670',
        'qualifies',
        'delivering high performance while using less than 1% of trainable parameters',
      ],
    ],
  },
  {
    id: 'llms-beat-static-analysis-for-security',
    text: 'LLMs find security defects in code review better than static analysis tools.',
    rqIds: ['rq1'],
    evidence: [
      [
        'W4391377026',
        'supports',
        'LLMs significantly outperform state-of-the-art static analysis tools',
      ],
    ],
  },
]

const CONCEPTS = [
  {
    id: 'automation-bias',
    title: 'Automation bias in review',
    colour: '#FFF4C2',
    body: 'Reviewers given an automated review anchor on it: see [[reviewers-anchor-on-llm-findings]] and {{W4411552852}}. Possible discussion point: does this trade breadth for speed, given [[llm-review-does-not-save-time]]?',
  },
  {
    id: 'benchmark-validity',
    title: 'Benchmark validity',
    colour: '#FFF4C2',
    body: 'Thread for objective O1. Text-match metrics ([[text-similarity-is-a-weak-metric]]) and noisy data ([[noisy-review-data-limits-models]]) both undermine reported gains. Candidates for better evaluation: {{W4412888458}}, {{W4409979239}} and the Outdated Rate in {{W4412703940}}.',
  },
]

// ---------- Fetch real metadata from OpenAlex ----------
const ids = Object.keys(CODING)
const url =
  `https://api.openalex.org/works?per_page=50&filter=openalex_id:${ids.join('|')}` +
  '&select=id,doi,title,publication_year,authorships,primary_location,locations,abstract_inverted_index,referenced_works,type'
process.stdout.write('Fetching metadata from OpenAlex…\n')
const res = await fetch(url, { headers: { 'User-Agent': 'strata-sample-vault' } })
if (!res.ok) throw new Error(`OpenAlex returned ${res.status}`)
const works = new Map((await res.json()).results.map((w) => [w.id.split('/').pop(), w]))

const abstractOf = (inv) =>
  inv
    ? Object.entries(inv)
        .flatMap(([word, at]) => at.map((i) => [i, word]))
        .sort((a, b) => a[0] - b[0])
        .map(([, w]) => w)
        .join(' ')
    : undefined
const ascii = (s) => s.normalize('NFKD').replace(/[^\w]/g, '').toLowerCase()
const STOP = new Set([
  'a',
  'an',
  'the',
  'on',
  'of',
  'to',
  'in',
  'for',
  'and',
  'with',
  'using',
  'towards',
  'toward',
  'from',
  'is',
  'are',
])
const used = new Set()
const citekey = (w) => {
  const family = w.authorships[0]?.author.display_name.split(' ').pop() ?? 'anon'
  const word =
    (w.title ?? '')
      .split(/\s+/)
      .map(ascii)
      .find((x) => x && !STOP.has(x)) ?? ''
  let key = `${ascii(family)}${w.publication_year}${word}`
  for (let i = 0; used.has(key); i++) key = `${key.replace(/[a-z]$/, '')}${'abcdefgh'[i]}`
  used.add(key)
  return key
}

const keyOf = new Map()
for (const id of ids) {
  const w = works.get(id)
  if (!w) throw new Error(`OpenAlex did not return ${id}`)
  keyOf.set(id, citekey(w))
}
const link = (text) => text.replace(/\{\{(W\d+)\}\}/g, (_, id) => `[[${keyOf.get(id)}]]`)

// ---------- Write the vault ----------
for (const sub of ['papers', 'claims', 'concepts', 'attachments', 'highlights', '.strata'])
  mkdirSync(join(dir, sub), { recursive: true })
writeFileSync(join(dir, 'strata.json'), JSON.stringify(manifest, null, 2))
const write = (rel, data, body = '') =>
  writeFileSync(
    join(dir, rel),
    `---\n${JSON.stringify(data, null, 2)}\n---\n${body ? `\n${body}\n` : ''}`,
  )

const pdfs = []
for (const id of ids) {
  const w = works.get(id)
  const c = CODING[id]
  const key = keyOf.get(id)
  const arxiv = (w.locations ?? [])
    .map((l) => l.landing_page_url ?? '')
    .map((u) => u.match(/arxiv\.org\/(?:abs|pdf)\/([\w.]+?)(?:v\d+)?$/)?.[1])
    .find(Boolean)
  const values = {}
  const one = (dim, value, extra) => value != null && (values[dim] = [{ value, ...extra }])
  one('method', c.m, c.q && { quote: c.q })
  one('setting', c.set)
  one('approach', c.ap)
  one('participants', c.n)
  if (c.task) values.task = c.task.map((value) => ({ value }))
  const cites = (w.referenced_works ?? []).map((r) => keyOf.get(r.split('/').pop())).filter(Boolean)
  write(
    `papers/${key}.md`,
    {
      title: w.title,
      authors: w.authorships.map((a) => {
        const parts = a.author.display_name.split(' ')
        return { family: parts.pop(), given: parts.join(' ') || undefined }
      }),
      year: w.publication_year,
      venue: w.primary_location?.source?.display_name,
      type: w.type,
      doi: w.doi?.replace('https://doi.org/', ''),
      ...(arxiv && { arxivId: arxiv }),
      openalexId: id,
      url: w.doi ?? (arxiv ? `https://arxiv.org/abs/${arxiv}` : undefined),
      abstract: abstractOf(w.abstract_inverted_index),
      addedAt: NOW,
      cites,
      projects: {
        [P]: {
          status: c.s,
          ...(!c.inbox && { triage: { decision: 'include', decidedAt: NOW } }),
          rqs: (c.rq ?? []).map(([rq, relevance]) => ({ rq, relevance })),
          values,
        },
      },
    },
    c.note ? link(c.note) : '',
  )
  if (arxiv) pdfs.push([key, arxiv])
}

for (const claim of CLAIMS)
  write(`claims/${claim.id}.md`, {
    projectId: P,
    text: claim.text,
    rqIds: claim.rqIds,
    createdFrom: 'manual',
    createdAt: NOW,
    evidence: claim.evidence.map(([paper, type, quote]) => ({
      paper: keyOf.get(paper),
      type,
      quote,
    })),
  })
for (const k of CONCEPTS)
  write(
    `concepts/${k.id}.md`,
    { projectId: P, title: k.title, colour: k.colour, createdAt: NOW },
    link(k.body),
  )

process.stdout.write(
  `Wrote ${ids.length} papers, ${CLAIMS.length} claims and ${CONCEPTS.length} concepts.\n`,
)

// ---------- Open-access PDFs from arXiv (politely, one at a time) ----------
if (withPdfs) {
  let ok = 0
  for (const [key, arxiv] of pdfs) {
    try {
      const r = await fetch(`https://arxiv.org/pdf/${arxiv}`, {
        headers: { 'User-Agent': 'strata-sample-vault' },
      })
      const buf = Buffer.from(await r.arrayBuffer())
      if (r.ok && buf.subarray(0, 4).toString() === '%PDF') {
        writeFileSync(join(dir, 'attachments', `${key}.pdf`), buf)
        ok++
        process.stdout.write(`  PDF ${ok}/${pdfs.length} ${key}\n`)
      }
    } catch {
      process.stdout.write(`  skipped ${key} (download failed)\n`)
    }
    await sleep(1500)
  }
  process.stdout.write(`Downloaded ${ok} arXiv PDFs.\n`)
}
process.stdout.write(`Done. In Strata choose "Open vault" and pick ${dir}\n`)
