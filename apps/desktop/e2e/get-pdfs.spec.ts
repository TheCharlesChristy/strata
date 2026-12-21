import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { _electron as electron, expect, test } from '@playwright/test'

const bib = resolve(__dirname, 'fixtures/papers.bib')
const PAPER = 'Mixed methods for mapping reading lists'

/** A tiny valid-looking PDF whose metadata title is `title`. */
const pdf = (title: string) => `%PDF-1.4\n1 0 obj << /Title (${title}) >> endobj\n%%EOF\n`

test('get missing PDFs: watch Downloads, match, attach, ask', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'strata-e2e-pdfs-'))
  const downloads = join(dir, 'Downloads')
  mkdirSync(downloads)
  // Electron asks GLib for Downloads, which reads it from $HOME/.config/user-dirs.dirs.
  mkdirSync(join(dir, '.config'))
  writeFileSync(join(dir, '.config/user-dirs.dirs'), 'XDG_DOWNLOAD_DIR="$HOME/Downloads"\n')
  const app = await electron.launch({
    args: [
      resolve(__dirname, '..'),
      `--user-data-dir=${join(dir, 'user-data')}`,
      ...(process.env['STRATA_E2E_NO_SANDBOX'] ? ['--no-sandbox'] : []),
    ],
    // A temp HOME, so the real Downloads folder is never touched.
    env: { ...process.env, STRATA_E2E_PICK: dir, HOME: dir },
  })
  const page = await app.firstWindow()

  await page.getByLabel('Project name').fill('PDF test')
  await page.getByRole('button', { name: 'Create project' }).click()
  await page.keyboard.press('Control+n')
  await page.locator('input[type=file]').setInputFiles(bib)
  await expect(page.getByText('Added 5 papers')).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Get missing PDFs' }).click()
  await expect(page.getByText('5 papers without a PDF')).toBeVisible()
  await page.getByRole('button', { name: 'Start watching Downloads' }).click()
  await expect(page.getByText('Watching for new PDFs…')).toBeVisible()
  await expect(page.getByText(downloads)).toBeVisible()

  // A PDF whose title matches a paper is attached and moved out of Downloads.
  writeFileSync(join(downloads, 'download.pdf'), pdf(PAPER))
  await expect(page.getByText('4 papers without a PDF')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText(/matched by title/)).toBeVisible()
  expect(readdirSync(downloads)).toEqual([])

  // One it cannot match waits for the user, who picks the paper.
  writeFileSync(join(downloads, '1-s2.0-S0000.pdf'), pdf('Untitled'))
  await expect(page.getByText('Which paper is')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Attach' }).click()
  await expect(page.getByText('3 papers without a PDF')).toBeVisible()
  await expect(page.getByText(/matched by you/)).toBeVisible()

  if (process.env['STRATA_E2E_SHOT'])
    await page.screenshot({ path: process.env['STRATA_E2E_SHOT'] })
  await app.close()
})
