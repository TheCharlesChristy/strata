import { join } from 'node:path'
import { app, BrowserWindow, Menu, shell } from 'electron'
import { registerFeatures } from './features'
import { cliCommand, runCli } from './features/update/cli'
import { isSmoke, runSmokeTest } from './smoke'

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    show: false,
    backgroundColor: '#F6F6F3',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  })
  win.once('ready-to-show', () => win.show())

  // The app window never navigates away or opens windows; external links go to the OS browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())

  if (isSmoke) runSmokeTest(win)
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl && !app.isPackaged) void win.loadURL(devUrl)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))
  return win
}

// `strata update` and friends run in the terminal and quit; they never open a window.
const cli = cliCommand()

if (cli) {
  app.disableHardwareAcceleration()
  void runCli(cli).then((code) => app.exit(code))
} else
  app.whenReady().then(() => {
    // Keep the macOS menu (copy/paste); elsewhere it would swallow Ctrl+Z before the app sees it.
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
    registerFeatures()
    createWindow()
    app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && createWindow())
  })

app.on('window-all-closed', () => app.quit())
