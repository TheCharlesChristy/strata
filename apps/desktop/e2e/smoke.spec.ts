import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron as electron, expect, test, type Page } from '@playwright/test'

const bib = resolve(__dirname, 'fixtures/papers.bib')
const PAPER = 'Lantern graphs for tracing citation drift'

const rail = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click()

/** Number of paper-to-question links in the current project's graph. */
const questionLinks = (page: Page) =>
  page.evaluate(async () => {
    const { projects } = await window.strata.vault.manifest()
    const graph = await window.strata.graph.get(projects[0]!.id)
    return graph.edges.filter((e) => e.kind === 'informs').length
  })

test('vault, project, import, link, undo, triage, table', async () => {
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

  // Vault: the native folder picker is replaced by STRATA_E2E_PICK.
  await page.getByLabel('Vault name').fill('Fictional vault')
  await page.getByRole('button', { name: 'Create vault' }).click()

  // Project with two questions and a Methodology dimension.
  await rail(page, 'Setup')
  await page.getByLabel('New project name').fill('Reading tools review')
  await page.getByRole('button', { name: 'Create project' }).click()
  for (const q of ['How do people map reading lists?', 'Which tools help note taking?']) {
    await page.getByLabel('New research question').fill(q)
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Text of ' + (q.startsWith('How') ? 'RQ1' : 'RQ2'))).toBeVisible()
  }
  await page.getByLabel('New dimension name').fill('Methodology')
  await page.keyboard.press('Enter')
  await page.getByLabel('New option for Methodology').fill('Case study')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Name of option Case study')).toBeVisible()

  // Import the BibTeX fixture (enrichment finds no network and stays silent).
  await rail(page, 'Graph')
  await page.keyboard.press('Control+n')
  await page.getByRole('tab', { name: 'Import file' }).click()
  await page.locator('input[type=file]').setInputFiles(bib)
  await expect(page.getByText('5 references found')).toBeVisible()
  await page.getByRole('button', { name: /^Import 5/ }).click()
  await page.getByRole('button', { name: 'Done' }).click()

  // Paper nodes are on the graph: jump-to-node finds them and selecting opens the side panel.
  await expect(page.getByText('5 to triage')).toBeVisible()
  await page.keyboard.press('Control+j')
  await page.getByLabel('Jump to node').fill('Lantern')
  await page.getByRole('option', { name: new RegExp(PAPER) }).click()
  await expect(page.getByRole('complementary', { name: 'Details' })).toContainText(PAPER)

  // Link it to RQ1 with the coding palette, then undo.
  expect(await questionLinks(page)).toBe(0)
  await page.keyboard.press('Control+.')
  await page.getByPlaceholder(/^Code 1 paper/).fill('RQ1')
  await page.keyboard.press('Enter')
  await expect.poll(() => questionLinks(page)).toBe(1)
  await page.getByRole('button', { name: 'Undo' }).last().click()
  await expect.poll(() => questionLinks(page)).toBe(0)

  // Triage: include the first paper.
  await rail(page, 'Inbox')
  await expect(page.getByText('0 of 5 triaged')).toBeVisible()
  await page.keyboard.press('i')
  await expect(page.getByText('1 of 5 triaged')).toBeVisible()

  // Table lens.
  await rail(page, 'Graph')
  await page.getByRole('tab', { name: 'Table' }).click()
  await expect(page.getByLabel('Filter papers')).toBeVisible()
  await expect(page.getByRole('cell', { name: PAPER, exact: true })).toBeVisible()

  await app.close()
})
