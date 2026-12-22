// @vitest-environment happy-dom
// Step 18: the ING exports folder on screen (log §36, D121–D126): the banner
// offering what's waiting there, Import opening the usual preview on
// Tracking, the file moved into Imported once its rows are in or there's
// nothing new in it, a file that isn't an export staying put, Not now, a file
// saved while the window was away, and Settings' row. The folder is kept in
// memory (memoryExports); the exports are the made-up ones.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyBudget, importInto, serialize } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import { App } from '../src/ui/App'
import type { PageId } from '../src/ui/pages'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES, MADE_UP_ING } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const TODAY = '2027-02-10'
const FOLDER = 'C:\\RJP_Documents\\ING exports'

let host: HTMLDivElement
let root: Root
let store: MemoryStore

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem(PRETEND_KEY, TODAY)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function madeUp(): BudgetFile {
  const r = fromWorkbook(readWorkbook(new Uint8Array(readFileSync(MADE_UP_FILES.base))))
  if (!r.ok) throw new Error(r.problem)
  return importInto(emptyBudget('2027-01-01', T0), r.read, T0)
}

/** RJPACC with these exports waiting in the folder, oldest first. */
async function show(waiting: Record<string, string>, start: PageId = 'month') {
  store = memoryStore({ 'budget.json': serialize(madeUp()) })
  store.exports.folder = FOLDER
  for (const [name, text] of Object.entries(waiting)) store.exports.waiting.set(name, text)
  const loaded = await loadBudget(store, TODAY, T0)
  await act(async () => root.render(<App start={start} store={store} loaded={loaded} saveDelay={0} />))
  await wait()
}

const wait = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))))
const click = async (el: Element) => {
  await act(async () => (el as HTMLElement).click())
  await wait()
}
const buttons = (within: ParentNode = host) => [...within.querySelectorAll<HTMLButtonElement>('button')]
const button = (name: string, within: ParentNode = host) => {
  const found = buttons(within).find((b) => b.textContent === name)
  if (!found) throw new Error(`no ${name} button`)
  return found
}
const banner = () => host.querySelector<HTMLElement>('[aria-labelledby="export-banner"]')
const dialog = () => host.querySelector<HTMLElement>('[role="dialog"]')
const words = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()
/** Brings the window back into view, as switching back from the browser does. */
const comeBack = async () => {
  await act(async () => void window.dispatchEvent(new Event('focus')))
  await wait()
}

describe('the ING exports folder (D121–D126)', () => {
  it('offers an export waiting there; Import shows the usual preview on Tracking, and Add moves it to Imported', async () => {
    await show({ 'Transactions jan.csv': MADE_UP_ING.jan })
    expect(words(banner())).toContain('New ING export')
    expect(words(banner())).toContain(`Transactions jan.csv in ${FOLDER}`)

    await click(button('Import', banner()!))
    expect(host.querySelector('h1')!.textContent).toBe('Tracking')
    expect(words(dialog())).toContain('Transactions jan.csv')
    // No banner while its preview is open.
    expect(banner()).toBeNull()
    await click(button('Add ING Orange Everyday', dialog()!))
    const add = buttons(dialog()!).find((b) => /^Add \d+ transactions?$/.test(b.textContent!))!
    await click(add)
    await wait()

    expect(dialog()).toBeNull()
    expect([...store.exports.waiting.keys()]).toEqual([])
    expect([...store.exports.imported.keys()]).toEqual(['Transactions jan.csv'])
    expect(store.files.has('transactions-2027.json')).toBe(true)
    expect(banner()).toBeNull()
    expect(words(host)).toContain('from Transactions jan.csv into ING Orange Everyday')
  })

  it('with several waiting, names the oldest and how many more, and Import opens the oldest', async () => {
    await show({ 'a jan.csv': MADE_UP_ING.jan, 'b feb.csv': MADE_UP_ING.feb, 'c mar.csv': MADE_UP_ING.mar })
    expect(words(banner())).toContain('3 new ING exports')
    expect(words(banner())).toContain('a jan.csv and 2 more')
    await click(button('Import', banner()!))
    expect(words(dialog())).toContain('a jan.csv')
  })

  it('a file with nothing new in it offers Move to Imported in place of Add', async () => {
    await show({ 'jan.csv': MADE_UP_ING.jan })
    await click(button('Import', banner()!))
    await click(button('Add ING Orange Everyday', dialog()!))
    await click(buttons(dialog()!).find((b) => /^Add \d+ transactions?$/.test(b.textContent!))!)
    await wait()
    // The same export saved again.
    store.exports.waiting.set('jan.csv', MADE_UP_ING.jan)
    await comeBack()
    await click(button('Import', banner()!))
    expect(words(dialog())).toContain('Everything in this file is in RJPACC already.')
    await click(button('Move to Imported', dialog()!))
    expect(dialog()).toBeNull()
    expect([...store.exports.waiting.keys()]).toEqual([])
    // Imported already had a jan.csv: the second is kept beside it.
    expect([...store.exports.imported.keys()]).toEqual(['jan.csv', 'jan (2).csv'])
  })

  it("a file that isn't an ING export stays in the folder, set aside so the next one is offered", async () => {
    await show({ 'notes.csv': 'Name,Phone\r\nSomeone,0400 000 000\r\n', 'jan.csv': MADE_UP_ING.jan })
    await click(button('Import', banner()!))
    expect(dialog()!.querySelector('.problem')).not.toBeNull()
    expect(words(dialog())).toContain('the file stays in the ING exports folder')
    expect(buttons(dialog()!).some((b) => b.textContent === 'Choose another file')).toBe(false)
    await click(button('Open folder', dialog()!))
    expect(store.exports.opened).toBe(1)
    await click(button('Cancel', dialog()!))
    expect([...store.exports.waiting.keys()]).toEqual(['notes.csv', 'jan.csv'])
    expect([...store.exports.imported.keys()]).toEqual([])
    expect(words(host)).toContain("notes.csv in the ING exports folder isn't an ING export, so RJPACC won't offer it again until it next opens")
    // The export after it is offered now.
    expect(words(banner())).toContain('New ING export')
    expect(words(banner())).toContain('jan.csv in')
  })

  it("an export whose rows couldn't be saved stays in the folder, to be offered again", async () => {
    await show({ 'jan.csv': MADE_UP_ING.jan })
    await click(button('Import', banner()!))
    await click(button('Add ING Orange Everyday', dialog()!))
    store.failNextWrite('The disk is full')
    await click(buttons(dialog()!).find((b) => /^Add \d+ transactions?$/.test(b.textContent!))!)
    await wait()
    expect(words(host)).toContain("but they're not saved yet")
    expect([...store.exports.waiting.keys()]).toEqual(['jan.csv'])
    expect([...store.exports.imported.keys()]).toEqual([])
  })

  it('Cancel leaves the export waiting, and the banner comes back', async () => {
    await show({ 'jan.csv': MADE_UP_ING.jan })
    await click(button('Import', banner()!))
    await click(button('Cancel', dialog()!))
    expect([...store.exports.waiting.keys()]).toEqual(['jan.csv'])
    expect(banner()).not.toBeNull()
  })

  it('Not now hides it until a different file arrives; one saved while the window was away shows on coming back', async () => {
    await show({ 'jan.csv': MADE_UP_ING.jan })
    await click(button('Not now', banner()!))
    expect(banner()).toBeNull()
    await comeBack()
    expect(banner()).toBeNull()
    store.exports.waiting.set('feb.csv', MADE_UP_ING.feb)
    await comeBack()
    expect(words(banner())).toContain('New ING export')
    expect(words(banner())).toContain('feb.csv in')
    expect(words(banner())).not.toContain('jan.csv')
  })

  it('a name passed over is forgotten once the file goes, so a new file saved under it is offered', async () => {
    await show({ 'Transactions.csv': MADE_UP_ING.jan })
    await click(button('Not now', banner()!))
    store.exports.waiting.delete('Transactions.csv')
    await comeBack()
    store.exports.waiting.set('Transactions.csv', MADE_UP_ING.feb)
    await comeBack()
    expect(words(banner())).toContain('Transactions.csv in')
  })

  it('Open folder on the banner opens the folder', async () => {
    await show({ 'jan.csv': MADE_UP_ING.jan })
    await click(button('Open folder', banner()!))
    expect(store.exports.opened).toBe(1)
  })

  it('nothing waiting: no banner', async () => {
    await show({})
    expect(banner()).toBeNull()
  })

  it("Settings › Data and backups shows the folder, what it's for, and Open folder", async () => {
    await show({}, 'settings')
    const row = [...host.querySelectorAll('.row')].find((r) => r.textContent!.includes('ING exports folder'))!
    expect(words(row)).toContain(FOLDER)
    expect(words(row)).toContain('Save ING\'s CSV exports here')
    await click(button('Open folder', row))
    expect(store.exports.opened).toBe(1)
  })

  it("a folder RJPACC can't use says so in Settings, and offers nothing", async () => {
    store = memoryStore({ 'budget.json': serialize(madeUp()) })
    store.exports.list = async () => {
      throw new Error('Access is denied')
    }
    const loaded = await loadBudget(store, TODAY, T0)
    await act(async () => root.render(<App start="settings" store={store} loaded={loaded} saveDelay={0} />))
    await wait()
    expect(banner()).toBeNull()
    expect(words(host)).toContain("RJPACC can't use this folder: Access is denied.")
  })
})
