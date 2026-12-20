// Step 0b: B's named colours, in light and dark (D33, design §11).
// Every colour lives in one place, the named colours at the top of
// src/ui/styles.css, and must match the table in docs/03-design.md §11,
// so the look can't drift from what Riley picked.
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(import.meta.dirname, '..')
const css = readFileSync(join(root, 'src', 'ui', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const design = readFileSync(join(root, 'docs', '03-design.md'), 'utf8')

/** Where the block that starts with `selector {` begins and ends in styles.css. */
function blockAt(selector: string): [number, number] {
  const start = css.indexOf(selector + ' {')
  expect(start, `no ${selector} in styles.css`).toBeGreaterThanOrEqual(0)
  return [start, css.indexOf('}', start) + 1]
}

/** The named values set inside that block. */
function namesIn(selector: string): Map<string, string> {
  const [start, end] = blockAt(selector)
  return new Map([...css.slice(start, end).matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

const light = namesIn(':root')
const darkAlways = namesIn(":root[data-theme='dark']")
const darkFollowing = namesIn(":root:not([data-theme='light'])")

/** Design §11's table: name → [light, dark]. */
const table = new Map(
  [...design.matchAll(/^\| `(--[\w-]+)` \| `([^`]+)` \| `([^`]+)` \|/gm)].map((m) => [m[1], [m[2], m[3]] as const]),
)

/** A colour written out: #hex, rgb(), rgba(), hsl(), hsla(). */
const COLOUR = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi

/** "#2457d6" or "rgba(17,24,39,.55)" written the same way, so the two can be compared. */
const same = (v: string) => v.toLowerCase().replace(/\s+/g, '').replace(/(\D)0\./g, '$1.')

describe("B's colours (design §11)", () => {
  it('the design table lists the 23 named colours', () => {
    expect(table.size).toBe(23)
  })

  it('light and dark name exactly the same colours, those in the table', () => {
    const names = [...table.keys()].sort()
    expect([...light.keys()].sort()).toEqual(names)
    expect([...darkAlways.keys()].sort()).toEqual(names)
    expect([...darkFollowing.keys()].sort()).toEqual(names)
  })

  it("each one's value is the table's, in both themes", () => {
    for (const [name, [l, d]] of table) {
      expect(same(light.get(name)!), `${name} light`).toBe(same(l))
      expect(same(darkAlways.get(name)!), `${name} dark`).toBe(same(d))
    }
  })

  it('"Match Windows" in dark is the same as "Dark"', () => {
    expect(darkFollowing).toEqual(darkAlways)
  })

  it('no colour is written anywhere else in styles.css', () => {
    // Blank out each colour block in place (so the others keep their places), then look.
    let blanked = css
    for (const selector of [':root', ":root[data-theme='dark']", ":root:not([data-theme='light'])"]) {
      const [start, end] = blockAt(selector)
      blanked = blanked.slice(0, start) + ' '.repeat(end - start) + blanked.slice(end)
    }
    expect(blanked.match(COLOUR)).toBeNull()
  })

  it('no screen writes a colour of its own (src/**/*.ts, *.tsx)', () => {
    const files = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f))
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) {
      const code = readFileSync(join(root, 'src', f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
      expect(code.match(COLOUR), f).toBeNull()
    }
  })
})

describe('text is readable: at least 4.5:1 in both themes', () => {
  // Text colour on each ground it's drawn on (design §11; the boards' pairs).
  const pairs: [string, string[]][] = [
    ['--ink', ['--bg', '--side', '--panel', '--active', '--tint', '--chip']],
    ['--muted', ['--bg', '--side', '--panel', '--tint']],
    ['--accent-ink', ['--side', '--panel', '--active', '--tint', '--warn-bg']],
    ['--on-accent', ['--accent']],
    ['--warn-ink', ['--warn-bg']],
    ['--n', ['--panel']],
    ['--f', ['--panel']],
    ['--e', ['--panel']],
    ['--good', ['--panel']],
    ['--bad', ['--panel']],
  ]
  for (const [themeName, theme] of [['light', light], ['dark', darkAlways]] as const) {
    it(themeName, () => {
      for (const [text, grounds] of pairs) {
        for (const ground of grounds) {
          expect(contrast(theme.get(text)!, theme.get(ground)!), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5)
        }
      }
    })
  }
})

/** WCAG contrast ratio between two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
