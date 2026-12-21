import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron as electron, expect, test, type Page } from '@playwright/test'

const bib = resolve(__dirname, 'fixtures/papers.bib')
const PAPER = 'Lantern graphs for tracing citation drift'

const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click()

/** Number of paper-to-question links in the current project's graph. */
const questionLinks = (page: Page) =>
  page.evaluate(async () => {
    const { projects } = await window.strata.vault.manifest()
    const graph = await window.strata.graph.get(projects[0]!.id)
    return graph.edges.filter((e) => e.kind === 'informs').length
  })

test('project, import, link, undo, review, papers', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'strata-e2e-'))
  const app = await electron.launch({
    args: [
      resolve(__dirname, '..'),
      `--user-data-dir=${join(dir, 'user-data')}`,
      ...(process.env['STRATA_E2E_NO_SANDBOX'] ? ['--no-sandbox'] : []),
    ],
    env: { ...process.env, STRATA_E2E_PICK: dir },
  })
  app.process().stderr?.on('data', (d) => process.stderr.write(d))
  const page = await app.firstWindow()
  page.on('crash', () => console.error('RENDERER CRASH'))
  page.on('pageerror', (e) => console.error('PAGEERROR', e))

  // Welcome: name the project; the native folder picker is replaced by STRATA_E2E_PICK.
  await page.getByLabel('Project name').fill('Reading tools review')
  await page.getByRole('button', { name: 'Create project' }).click()

  // Project: two questions and a Methodology category with one option.
  await tab(page, 'Project')
  await page.getByLabel('New research question').fill('How do people map reading lists?')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Text of RQ1')).toBeVisible()
  await page.getByLabel('New research question').fill('Which tools help note taking?')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Text of RQ2')).toBeVisible()
  await page.getByLabel('New dimension name').fill('Methodology')
  await page.keyboard.press('Enter')
  await page.getByLabel('New option for Methodology').fill('Case study')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Name of option Case study')).toBeVisible()

  // Import the BibTeX fixture: papers are added at once (enrichment finds no network and stays silent).
  await tab(page, 'Papers')
  await page.keyboard.press('Control+n')
  await page.locator('input[type=file]').setInputFiles(bib)
  await expect(page.getByText('Added 5 papers')).toBeVisible()

  // Select a paper in the list.
  await expect(page.getByText('5 new papers')).toBeVisible()
  await page.getByText(PAPER, { exact: true }).first().click()

  // Link it to RQ1 with the coding palette, then undo.
  expect(await questionLinks(page)).toBe(0)
  await page.keyboard.press('Control+.')
  await page.getByPlaceholder(/^Code 1 paper/).fill('RQ1')
  await page.keyboard.press('Enter')
  await expect.poll(() => questionLinks(page)).toBe(1)
  await page.getByRole('button', { name: 'Undo' }).last().click()
  await expect.poll(() => questionLinks(page)).toBe(0)

  // Review: include the first paper.
  await page.getByRole('button', { name: 'Review', exact: true }).click()
  await expect(page.getByText('0 of 5 reviewed')).toBeVisible()
  await page.keyboard.press('i')
  await expect(page.getByText('1 of 5 reviewed')).toBeVisible()

  // Papers list.
  await tab(page, 'Papers')
  await expect(page.getByLabel('Filter papers')).toBeVisible()
  await expect(page.getByText(PAPER, { exact: true }).first()).toBeVisible()

  await app.close()
})
