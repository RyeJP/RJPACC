// RJPACC's version (D111, D113) is written in three files, which must always
// agree: package.json (npm, and Settings through vite.config.ts),
// src-tauri/tauri.conf.json (the installer's name and Windows' Installed apps)
// and src-tauri/Cargo.toml (the program itself). A release changes all three.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const npm: string = JSON.parse(read('package.json')).version
const tauri: string = JSON.parse(read('src-tauri/tauri.conf.json')).version
// Cargo.toml's [package] section: from its heading to the next line starting "[".
const pkg = read('src-tauri/Cargo.toml').split(/^\[package\]\s*$/m)[1]?.split(/^\[/m)[0] ?? ''
const cargo = /^version\s*=\s*"([^"]+)"/m.exec(pkg)?.[1]

describe("RJPACC's version", () => {
  it('is the same in package.json, tauri.conf.json and Cargo.toml', () => {
    expect(tauri).toBe(npm)
    expect(cargo).toBe(npm)
  })

  it('is three numbers, major.minor.patch', () => {
    expect(npm).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('is the one the screens show', () => {
    expect(__APP_VERSION__).toBe(npm)
  })
})
