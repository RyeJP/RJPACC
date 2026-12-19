// @vitest-environment happy-dom
// Step 0b: the window's side menu and pages, and the theme switch in
// Settings › Look. The whole app runs here in a pretend page (happy-dom);
// the Tauri side is skipped, since isTauri() is false outside the app.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { App } from '../src/ui/App'
import { PAGES } from '../src/ui/pages'
import { THEME_KEY } from '../src/ui/theme'

// React's act() needs to be told it's running in a test.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const show = (start?: Parameters<typeof App>[0]['start']) => act(() => root.render(<App start={start} />))
const menu = () => [...host.querySelectorAll<HTMLButtonElement>('nav button')]
const title = () => host.querySelector('h1')?.textContent
const current = () => host.querySelector('nav [aria-current="page"]')?.textContent
const click = (el: HTMLElement) => act(() => el.click())
const button = (name: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === name)!

describe('the side menu', () => {
  it('lists the nine pages in order, This month first', () => {
    show()
    expect(menu().map((b) => b.textContent)).toEqual([
      'This month', 'Budget', 'Tracking', 'Bills', 'Money order', 'Loan and what-ifs', 'Net worth', 'Investing', 'Settings',
    ])
    expect(title()).toBe('This month')
    expect(current()).toBe('This month')
  })

  it('a click opens each page and marks it as the current one', () => {
    show()
    for (const page of PAGES) {
      click(menu().find((b) => b.textContent === page.name)!)
      expect(title()).toBe(page.name)
      expect(current()).toBe(page.name)
      expect(host.querySelectorAll('nav [aria-current]')).toHaveLength(1)
    }
  })

  it('an empty page says which step fills it', () => {
    show('bills')
    expect(host.querySelector('main')?.textContent).toContain('Nothing here yet: built in step 9.')
  })
})

describe('Settings › Look', () => {
  const pressed = () => host.querySelector('[aria-label="Theme"] [aria-pressed="true"]')?.textContent

  it('starts on Match Windows, leaving the page to follow Windows', () => {
    show('settings')
    expect(pressed()).toBe('Match Windows')
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(host.textContent).toMatch(/Windows is set to (light|dark), so RJPACC is (light|dark)\./)
  })

  it('Dark and Light set the page, and are remembered', () => {
    show('settings')
    click(button('Dark'))
    expect(pressed()).toBe('Dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')

    click(button('Light'))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
  })

  it('the choice is used next time the app opens', () => {
    localStorage.setItem(THEME_KEY, 'dark')
    show()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('Match Windows forgets the choice', () => {
    localStorage.setItem(THEME_KEY, 'light')
    show('settings')
    click(button('Match Windows'))
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })
})
