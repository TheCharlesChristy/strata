import { app, type BrowserWindow } from 'electron'

/** `--smoke`: load the window, check the renderer mounted, print the result and exit. */
export const isSmoke = process.argv.includes('--smoke')

export function runSmokeTest(win: BrowserWindow): void {
  const fail = (why: string) => {
    console.error(`SMOKE FAIL: ${why}`)
    app.exit(1)
  }
  const timer = setTimeout(() => fail('timed out'), 20_000)
  win.webContents.on('console-message', (e) => {
    if (e.level === 'error') fail(`renderer console error: ${e.message}`)
  })
  win.webContents.on('did-fail-load', (_e, code, desc) => fail(`load failed: ${code} ${desc}`))
  win.webContents.on('render-process-gone', (_e, d) => fail(`renderer gone: ${d.reason}`))
  win.webContents.on('did-finish-load', async () => {
    const ok = await win.webContents.executeJavaScript(
      `typeof window.strata?.vault?.recent === 'function' && !!document.querySelector('#root > *')`,
    )
    clearTimeout(timer)
    if (!ok) return fail('renderer did not mount or window.strata is missing')
    console.log('SMOKE OK')
    app.quit()
  })
}
