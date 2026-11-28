import { join } from 'node:path'
import { app, BrowserWindow, Menu, nativeTheme, shell } from 'electron'
import { registerFeatures } from './features'
import { APP_ORIGIN, serveApp } from './schemes'
import { isSmoke, runSmokeTest } from './smoke'

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#15171A' : '#F6F6F3',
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
  else void win.loadURL(`${APP_ORIGIN}/index.html`)
  return win
}

app.whenReady().then(() => {
  // Keep the macOS menu (copy/paste); elsewhere it would swallow Ctrl+Z before the app sees it.
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
  serveApp(join(__dirname, '../renderer'))
  registerFeatures()
  createWindow()
  app.on('activate', () => BrowserWindow.getAllWindows().length === 0 && createWindow())
})

app.on('window-all-closed', () => app.quit())
