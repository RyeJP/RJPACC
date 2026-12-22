// @vitest-environment happy-dom
// The window: the side menu and pages (step 0b); Settings › Look, now kept in
// budget.json (D34); and step 3's Data and backups card, the backup reminder
// (D25, D44, D45) and saving by itself (D46). The whole app runs here in a
// pretend page (happy-dom), with its files kept in memory (memoryStore); the
// Tauri side is skipped, since isTauri() is false outside the app.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { changeSettings, emptyBudget, parseBudget, serialize } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { localDate, PRETEND_KEY } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import { App } from '../src/ui/App'
import { PAGES, type PageId } from '../src/ui/pages'

// React's act() needs to be told it's running in a test.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const FOLDER = 'C:\\Users\\Someone\\Documents\\RJPACC (dev copy)'

let host: HTMLDivElement
let root: Root
let store: MemoryStore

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

/** Opens RJPACC as main.tsx does, on the files given (none: the first run). */
async function show({ start, files, budget, today }: { start?: PageId; files?: Record<string, string>; budget?: BudgetFile; today?: string } = {}) {
  if (today) localStorage.setItem(PRETEND_KEY, today)
  store = memoryStore(budget ? { 'budget.json': serialize(budget) } : files, FOLDER)
  const loaded = await loadBudget(store, today ?? localDate(), T0)
  store.writes.length = 0
  await act(async () => root.render(<App start={start} store={store} loaded={loaded} saveDelay={0} />))
}

/** Closes and opens RJPACC again on the same files. */
async function reopen(start?: PageId) {
  act(() => root.unmount())
  root = createRoot(host)
  const loaded = await loadBudget(store, localStorage.getItem(PRETEND_KEY) ?? localDate(), T0)
  await act(async () => root.render(<App start={start} store={store} loaded={loaded} saveDelay={0} />))
}

/** Lets a save (saveDelay 0) happen. */
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))))
const saved = () => {
  const parsed = parseBudget(store.files.get('budget.json')!)
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}

const menu = () => [...host.querySelectorAll<HTMLButtonElement>('nav button')]
const title = () => host.querySelector('h1')?.textContent
const current = () => host.querySelector('nav [aria-current="page"]')?.textContent
const click = (el: HTMLElement) => act(() => el.click())
const button = (name: string, within: ParentNode = host) => {
  const found = [...within.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === name)
  if (!found) throw new Error(`no ${name} button`)
  return found
}
const banner = () => host.querySelector<HTMLElement>('[aria-label="Backup reminder"]')
const alerts = () => [...host.querySelectorAll('[role="alert"]')].map((a) => a.textContent)
const field = (label: string) => {
  const l = [...host.querySelectorAll('.field')].find((f) => f.querySelector('.label')?.textContent === label)
  if (!l) throw new Error(`no ${label} field`)
  return l
}
/** Leaves a box (as Tab or a click elsewhere does). */
const leave = (input: HTMLInputElement) => act(() => void input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
function type(input: HTMLInputElement, value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    set.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/** Today's month as This month's title: "December 2026". */
function monthTitle(): string {
  const [y, m] = localDate().split('-').map(Number)
  return `${new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-AU', { month: 'long', timeZone: 'UTC' })} ${y}`
}

describe('the side menu', () => {
  it('lists the pages in order, This month first, Purchase until settlement', async () => {
    await show()
    expect(menu().map((b) => b.textContent)).toEqual([
      'This month', 'Budget', 'Tracking', 'Bills', 'Money order', 'Purchase', 'Loan and what-ifs', 'Net worth', 'Investing', 'Super', 'Settings',
    ])
    // This month's title is the month itself (the canvas's board: "March 2027").
    expect(title()).toBe(monthTitle())
    expect(current()).toBe('This month')
  })

  it('a click opens each page and marks it as the current one', async () => {
    await show()
    for (const page of PAGES) {
      click(menu().find((b) => b.textContent === page.name)!)
      expect(title()).toBe(page.id === 'month' ? monthTitle() : page.name)
      expect(current()).toBe(page.name)
      expect(host.querySelectorAll('nav [aria-current]')).toHaveLength(1)
    }
  })

  it('with the budget empty, Investing (step 15) says to start by importing', async () => {
    await show({ start: 'investing' })
    expect(host.querySelector('main')?.textContent).toContain('Start by importing your workbook')
  })

  it('with the budget empty, Super (step 15b) still works: super isn’t in the workbook', async () => {
    await show({ start: 'super' })
    const main = host.querySelector('main')!.textContent!
    expect(main).not.toContain('Start by importing your workbook')
    expect(main).toContain('No balance yet')
  })
})

describe('Settings › Look', () => {
  const pressed = () => host.querySelector('[aria-label="Theme"] [aria-pressed="true"]')?.textContent

  it('starts on Match Windows, leaving the page to follow Windows', async () => {
    await show({ start: 'settings' })
    expect(pressed()).toBe('Match Windows')
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(host.textContent).toMatch(/Windows is set to (light|dark), so RJPACC is (light|dark)\./)
  })

  it('Dark and Light set the page, and are saved in budget.json (D34)', async () => {
    await show({ start: 'settings' })
    click(button('Dark'))
    expect(pressed()).toBe('Dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    await settle()
    expect(saved().settings.theme).toBe('dark')

    click(button('Light'))
    expect(document.documentElement.dataset.theme).toBe('light')
    await settle()
    expect(saved().settings.theme).toBe('light')
    expect(localStorage.getItem('rjpacc.theme')).toBeNull()
  })

  it('the choice is used next time the app opens', async () => {
    await show({ budget: changeSettings(emptyBudget('2027-01-01', T0), { theme: 'dark' }, T0) })
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('Match Windows goes back to following Windows', async () => {
    await show({ start: 'settings', budget: changeSettings(emptyBudget('2027-01-01', T0), { theme: 'light' }, T0) })
    click(button('Match Windows'))
    expect(document.documentElement.dataset.theme).toBeUndefined()
    await settle()
    expect(saved().settings.theme).toBe('system')
  })
})

describe('Settings › Data and backups', () => {
  it('shows the folder, and Open folder opens it', async () => {
    await show({ start: 'settings', today: '2027-01-05' })
    expect(field('Data folder').textContent).toContain(FOLDER)
    click(button('Open folder'))
    expect(store.opened).toBe(1)
  })

  it('before the first backup, says when RJPACC started', async () => {
    await show({ start: 'settings', budget: emptyBudget('2027-01-01', T0), today: '2027-01-05' })
    expect(field('Last backup').textContent).toBe('Last backupNot yet; RJPACC started 1 Jan 2027 4 days ago')
  })

  it("I've backed it up records today", async () => {
    await show({ start: 'settings', budget: emptyBudget('2027-01-01', T0), today: '2027-01-05' })
    click(button("I've backed it up"))
    expect(field('Last backup').textContent).toBe('Last backup5 Jan 2027 today')
    await settle()
    expect(saved().settings.lastBackup).toBe('2027-01-05')
  })

  it('the reminder days can be changed: a whole number from 1, saved on leaving the box or Enter', async () => {
    await show({ start: 'settings', budget: emptyBudget('2027-01-01', T0), today: '2027-01-05' })
    const input = host.querySelector<HTMLInputElement>('#backup-days')!
    expect(input.value).toBe('30')
    // Typing 14 doesn't save 1 on the way.
    type(input, '1')
    type(input, '14')
    await settle()
    expect(store.writes).toEqual([])
    leave(input)
    await settle()
    expect(store.writes).toHaveLength(1)
    expect(saved().settings.backupDays).toBe(14)

    type(input, '7')
    act(() => void input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    await settle()
    expect(saved().settings.backupDays).toBe(7)

    for (const wrong of ['0', '', '2.5', 'ten', '3651']) {
      type(input, wrong)
      leave(input)
      await settle()
      expect(host.textContent).toContain('A whole number of days, from 1 to 3650.')
      expect(saved().settings.backupDays).toBe(7)
    }
  })

  it('the last backup is marked warm once the reminder is due', async () => {
    await show({ start: 'settings', budget: changeSettings(emptyBudget('2027-01-01', T0), { lastBackup: '2027-01-02' }, T0), today: '2027-01-31' })
    expect(host.querySelector('[data-testid="backup-age"]')?.className).toBe('chip')
    await reopen('settings')
    localStorage.setItem(PRETEND_KEY, '2027-02-01')
    await reopen('settings')
    expect(host.querySelector('[data-testid="backup-age"]')?.className).toBe('chip warn')
    expect(host.querySelector('[data-testid="backup-age"]')?.textContent).toBe('30 days ago')
  })
})

describe('the backup reminder (D25, D44, D45)', () => {
  const started = emptyBudget('2027-01-01', T0)

  it('not before 30 days', async () => {
    await show({ budget: started, today: '2027-01-30' })
    expect(banner()).toBeNull()
  })

  it('after 30 days with no backup, on every page, with the folder', async () => {
    await show({ budget: started, today: '2027-02-01' })
    expect(banner()?.textContent).toContain("It's 31 days since RJPACC started, and there's no backup yet.")
    expect(banner()?.textContent).toContain(FOLDER)
    for (const page of PAGES) {
      click(menu().find((b) => b.textContent === page.name)!)
      expect(banner(), page.name).not.toBeNull()
    }
  })

  it('counts from the last backup once there is one', async () => {
    await show({ budget: changeSettings(started, { lastBackup: '2027-03-01' }, T0), today: '2027-04-10' })
    expect(banner()?.textContent).toContain("It's 40 days since your last backup.")
  })

  it('Open folder opens the folder', async () => {
    await show({ budget: started, today: '2027-02-01' })
    click(button('Open folder', banner()!))
    expect(store.opened).toBe(1)
  })

  it('Not now hides it until RJPACC next opens, and records nothing', async () => {
    await show({ budget: started, today: '2027-02-01' })
    click(button('Not now'))
    expect(banner()).toBeNull()
    click(menu()[1])
    expect(banner()).toBeNull()
    await settle()
    expect(store.writes).toEqual([])
    await reopen()
    expect(banner()).not.toBeNull()
  })

  it("I've backed it up hides it, records today, and stays gone after reopening", async () => {
    await show({ budget: started, today: '2027-02-01' })
    click(button("I've backed it up", banner()!))
    expect(banner()).toBeNull()
    await settle()
    expect(saved().settings.lastBackup).toBe('2027-02-01')
    await reopen()
    expect(banner()).toBeNull()
  })

  it('follows the reminder days setting', async () => {
    await show({ budget: changeSettings(started, { lastBackup: '2027-03-01', backupDays: 7 }, T0), today: '2027-03-08' })
    expect(banner()?.textContent).toContain("It's 7 days")
  })
})

describe('the dev copy card', () => {
  it('pretend today is a later date brings the reminder; Back to today ends it', async () => {
    await show({ start: 'settings', budget: emptyBudget(localDate(), T0) })
    expect(banner()).toBeNull()
    const pretend = host.querySelector<HTMLInputElement>('#pretend')!
    type(pretend, '2099-01-01')
    expect(banner()).not.toBeNull()
    expect(localStorage.getItem(PRETEND_KEY)).toBe('2099-01-01')
    click(button('Back to today'))
    expect(banner()).toBeNull()
    expect(localStorage.getItem(PRETEND_KEY)).toBeNull()
  })

  it("isn't there in the installed RJPACC", async () => {
    store = memoryStore({}, FOLDER)
    store.dev = false
    const loaded = await loadBudget(store, '2027-01-05', T0)
    await act(async () => root.render(<App start="settings" store={store} loaded={loaded} saveDelay={0} />))
    expect(host.querySelector('#pretend')).toBeNull()
    expect(host.textContent).not.toContain('Dev copy')
    expect(host.querySelector('.version')?.textContent).toBe(`RJPACC ${__APP_VERSION__}`)
  })

  it('Data and backups ends with the version, marked as the dev copy (D113)', async () => {
    await show({ start: 'settings', budget: emptyBudget('2027-01-01', T0) })
    expect(host.querySelector('.version')?.textContent).toBe(`RJPACC ${__APP_VERSION__} (dev copy)`)
  })
})

describe("when the data can't be read or saved", () => {
  it("a budget.json that isn't right is reported, and nothing is saved over it", async () => {
    const broken = serialize(emptyBudget('2027-01-01', T0)).slice(0, 100)
    await show({ start: 'settings', files: { 'budget.json': broken } })
    expect(alerts().join()).toContain("RJPACC can't read its data")
    expect(alerts().join()).toContain("budget.json isn't readable: it isn't complete, valid JSON.")
    expect(alerts().join()).toContain(FOLDER)
    // The theme still works for now, but isn't saved.
    click(button('Dark'))
    expect(document.documentElement.dataset.theme).toBe('dark')
    await settle()
    expect(store.writes).toEqual([])
    expect(store.files.get('budget.json')).toBe(broken)
    expect(host.textContent).toContain("Backups can't be recorded until budget.json is readable again")
  })

  it("a failed save says so, and the next change saves it", async () => {
    await show({ start: 'settings', budget: emptyBudget('2027-01-01', T0), today: '2027-01-05' })
    store.failNextWrite('There is not enough space on the disk. (os error 112)')
    click(button('Dark'))
    await settle()
    expect(alerts().join()).toContain("Your last change isn't saved")
    expect(alerts().join()).toContain('There is not enough space on the disk. (os error 112).')
    expect(saved().settings.theme).toBe('system')

    click(button('Light'))
    await settle()
    expect(alerts()).toEqual([])
    expect(saved().settings.theme).toBe('light')
  })
})
