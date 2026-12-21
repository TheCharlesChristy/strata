import { describe, expect, it } from 'vitest'
import {
  cliArgs,
  compareVersions,
  detectInstallKind,
  explainHttp,
  pickAsset,
  type Release,
} from './release'

const release = (names: string[]): Release => ({
  tag_name: 'v0.3.0',
  html_url: 'https://github.com/x/y/releases/tag/v0.3.0',
  assets: names.map((name, id) => ({ id, name, url: `https://api.github.com/a/${id}` })),
})

describe('compareVersions', () => {
  it('orders by number, not text, and ignores a leading v and pre-release tags', () => {
    expect(compareVersions('0.10.0', '0.9.9')).toBeGreaterThan(0)
    expect(compareVersions('v0.3.0', '0.3.0')).toBe(0)
    expect(compareVersions('0.3', '0.3.0')).toBe(0)
    expect(compareVersions('0.2.0', '0.3.0')).toBeLessThan(0)
    expect(compareVersions('1.0.0-beta', '1.0.0')).toBe(0)
  })
})

describe('pickAsset', () => {
  const r = release(['Strata-0.3.0-x86_64.AppImage', 'Strata-0.3.0-amd64.deb'])
  it('picks the file for the install kind', () => {
    expect(pickAsset(r, 'deb')?.name).toBe('Strata-0.3.0-amd64.deb')
    expect(pickAsset(r, 'appimage')?.name).toBe('Strata-0.3.0-x86_64.AppImage')
    expect(pickAsset(r, 'source')).toBeNull()
    expect(pickAsset(release([]), 'deb')).toBeNull()
  })
})

describe('detectInstallKind', () => {
  it('tells AppImage, .deb and source apart', () => {
    expect(detectInstallKind({ APPIMAGE: '/x/S.AppImage' }, true, 'linux')).toBe('appimage')
    expect(detectInstallKind({}, true, 'linux')).toBe('deb')
    expect(detectInstallKind({}, false, 'linux')).toBe('source')
  })
})

describe('explainHttp', () => {
  it('points at gh auth login when a private repo hides the release', () => {
    expect(explainHttp(404, false)).toMatch(/gh auth login/)
    expect(explainHttp(404, true)).toMatch(/No Strata release/)
    expect(explainHttp(500, true)).toMatch(/500/)
  })
})

describe('cliArgs', () => {
  it('drops the program (and app folder in dev) and Chromium switches', () => {
    expect(cliArgs(['/opt/Strata/strata', 'update', '--check'], true)).toEqual([
      'update',
      '--check',
    ])
    expect(cliArgs(['electron', '.', '--no-sandbox', 'version'], false)).toEqual(['version'])
    expect(cliArgs(['/opt/Strata/strata', '--no-sandbox'], true)).toEqual([])
  })
})
