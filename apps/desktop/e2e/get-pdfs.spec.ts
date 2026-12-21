import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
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

test("get missing PDFs in Strata's browser: Get PDF saves and opens the next paper", async () => {
  const dir = mkdtempSync(join(tmpdir(), 'strata-e2e-browse-'))
  // A fake publisher: each paper page carries the citation_pdf_url tag publishers add.
  // Paper "one" works like IEEE Xplore: its PDF link is a viewer page showing the PDF in a frame.
  const server = createServer((req, res) => {
    const m = /^\/(paper|pdf|stamp)\/(\w+)/.exec(req.url ?? '')
    if (m?.[1] === 'pdf') {
      res.writeHead(200, { 'content-type': 'application/pdf' })
      return res.end(pdf(`Paper ${m[2]}`))
    }
    res.writeHead(m ? 200 : 404, { 'content-type': 'text/html' })
    if (m?.[1] === 'stamp')
      return res.end(`<html><body><iframe src="/pdf/${m[2]}"></iframe></body></html>`)
    const link = m?.[2] === 'one' ? `/stamp/${m[2]}` : `/pdf/${m?.[2]}`
    res.end(
      `<html><head><title>${m?.[2]}</title><meta name="citation_pdf_url" content="${link}"></head><body>Paper ${m?.[2]}</body></html>`,
    )
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  const port = (server.address() as AddressInfo).port
  const bibFile = join(dir, 'web.bib')
  writeFileSync(
    bibFile,
    ['one', 'two', 'three']
      .map(
        (k, i) =>
          `@article{${k}, title={Fictional web paper ${k}}, author={Doe, Jo}, year={${2020 + i}}, url={http://127.0.0.1:${port}/paper/${k}}}`,
      )
      .join('\n'),
  )

  const app = await electron.launch({
    args: [
      resolve(__dirname, '..'),
      `--user-data-dir=${join(dir, 'user-data')}`,
      ...(process.env['STRATA_E2E_NO_SANDBOX'] ? ['--no-sandbox'] : []),
    ],
    env: { ...process.env, STRATA_E2E_PICK: dir, HOME: dir },
  })
  const page = await app.firstWindow()
  await page.getByLabel('Project name').fill('Browse test')
  await page.getByRole('button', { name: 'Create project' }).click()
  await page.keyboard.press('Control+n')
  await page.locator('input[type=file]').setInputFiles(bibFile)
  await expect(page.getByText('Added 3 papers')).toBeVisible()
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Get missing PDFs' }).click()
  await page.getByRole('button', { name: 'Go through them in Strata' }).click()
  // Newest first: three, then two.
  await expect(page.getByText('Fictional web paper three')).toBeVisible()
  await page.getByRole('button', { name: 'Get PDF' }).click()
  await expect(page.getByText('Fictional web paper two')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('2 left')).toBeVisible()
  const attachments = () => readdirSync(join(dir, 'Browse test', 'attachments'))
  expect(attachments()).toHaveLength(1)
  // The next paper's page must not inherit the previous page's PDF.
  await page.waitForTimeout(2000)
  expect(attachments()).toHaveLength(1)
  await page.getByRole('button', { name: 'Get PDF' }).click()
  await expect(page.getByText('Fictional web paper one')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('1 left')).toBeVisible()
  expect(attachments()).toHaveLength(2)
  // A PDF inside the viewer page's frame is saved too.
  await page.getByRole('button', { name: 'Get PDF' }).click()
  await expect(page.getByText('Every paper has a PDF.')).toBeVisible({ timeout: 15_000 })
  expect(attachments()).toHaveLength(3)

  if (process.env['STRATA_E2E_SHOT_BROWSE'])
    await page.screenshot({ path: process.env['STRATA_E2E_SHOT_BROWSE'] })
  await app.close()
  server.close()
})
