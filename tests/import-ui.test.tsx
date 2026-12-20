// @vitest-environment happy-dom
// Importing the workbook on screen (step 4; D49–D51): Settings › Data and
// backups › Import workbook…, the preview, Import, replacing a budget that
// isn't empty (the old one kept as budget.before-import.json), Cancel, a file
// that isn't the workbook, and This month's hint while the budget is empty.
// The made-up workbook stands in for Riley's; files are kept in memory.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { BEFORE_IMPORT_FILE, emptyBudget, importInto, parseBudget, serialize } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { localDate } from '../src/data/today'
import type { BudgetFile } from '../src/data/types'
import { App } from '../src/ui/App'
import { money } from '../src/ui/money'
import type { PageId } from '../src/ui/pages'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const BYTES = new Uint8Array(readFileSync(MADE_UP_FILES.base))

let host: HTMLDivElement
let root: Root
let store: MemoryStore

beforeEach(() => {
  localStorage.clear()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function show(start: PageId, budget?: BudgetFile) {
  store = memoryStore(budget ? { 'budget.json': serialize(budget) } : {})
  const loaded = await loadBudget(store, localDate(), T0)
  store.writes.length = 0
  await act(async () => root.render(<App start={start} store={store} loaded={loaded} saveDelay={0} />))
}

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))))
const click = async (el: HTMLElement) => {
  await act(async () => el.click())
  await settle()
}
const button = (name: string, within: ParentNode = host) => {
  const found = [...within.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === name || b.getAttribute('aria-label') === name)
  if (!found) throw new Error(`no ${name} button`)
  return found
}
const dialog = () => host.querySelector<HTMLElement>('[role="dialog"]')
const saved = () => {
  const parsed = parseBudget(store.files.get('budget.json')!)
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}

/** Chooses a file in the window's file chooser, as Riley would. */
async function choose(name: string, bytes: Uint8Array) {
  const input = host.querySelector<HTMLInputElement>('[data-testid="workbook-file"]')!
  const file = new File([new Uint8Array(bytes)], name)
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })))
  await settle()
}

const madeUpImport = () => {
  const r = fromWorkbook(readWorkbook(BYTES))
  if (!r.ok) throw new Error(r.problem)
  return r.read
}

describe('This month, while the budget is empty', () => {
  it('says to start by importing the workbook, and goes to Settings', async () => {
    await show('month')
    expect(host.textContent).toContain('Start by importing your workbook')
    await click(button('Go to Settings'))
    expect(host.querySelector('h1')?.textContent).toBe('Settings')
    expect(button('Import workbook…')).toBeTruthy()
  })

  it("doesn't once there's a budget", async () => {
    await show('month', importInto(emptyBudget('2027-01-01', T0), madeUpImport(), T0))
    expect(host.textContent).not.toContain('Start by importing')
    // Step 5: the three plans instead.
    expect(host.textContent).toContain('left before transfers')
  })
})

describe('importing into an empty budget', () => {
  it('shows the preview, and changes nothing until Import', async () => {
    await show('settings')
    await choose('made-up-budget.xlsx', BYTES)
    const d = dialog()!
    expect(d).toBeTruthy()
    expect(document.activeElement).toBe(d)
    expect(d.textContent).toContain('made-up-budget.xlsx')
    const imp = madeUpImport()
    expect(d.querySelector('.tile.main .tile-figure')?.textContent).toBe(String(imp.inputs.lines.length))
    expect(d.textContent).toContain('Matches the workbook')
    expect(d.textContent).toContain(money(imp.figures.cashFlow.normal.leftBeforeTransfers))
    expect(d.textContent).toContain(`Investment check: ${imp.figures.investmentCheck}`)
    expect(d.querySelector('[aria-label="Replacing the budget"]')).toBeNull()
    expect(store.writes).toEqual([])

    await click(button('Import', d))
    expect(dialog()).toBeNull()
    expect(saved().lines).toHaveLength(imp.inputs.lines.length)
    expect(store.files.has(BEFORE_IMPORT_FILE)).toBe(false)
    expect(host.querySelector('[role="status"]')?.textContent).toBe(`Imported made-up-budget.xlsx: ${imp.inputs.lines.length} lines.`)
  })

  it("says so if the import couldn't be saved yet, and saves it with the next try", async () => {
    await show('settings')
    await choose('made-up-budget.xlsx', BYTES)
    store.failNextWrite('The disk is full')
    await click(button('Import', dialog()!))
    expect(dialog()).toBeNull()
    expect(host.querySelector('.row [role="status"]')?.textContent).toBe(`Imported made-up-budget.xlsx: ${madeUpImport().inputs.lines.length} lines, but not saved yet: see the message at the top.`)
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Your last change isn't saved")
    expect(saved().lines).toEqual([])
  })

  it('Cancel, Close and Escape change nothing', async () => {
    await show('settings')
    for (const close of [() => click(button('Cancel', dialog()!)), () => click(button('Close', dialog()!)), () => act(async () => void dialog()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))]) {
      await choose('made-up-budget.xlsx', BYTES)
      expect(dialog()).toBeTruthy()
      await close()
      expect(dialog()).toBeNull()
    }
    expect(store.writes).toEqual([])
    expect(saved().lines).toEqual([])
  })
})

describe('importing over a budget that already holds something (D50)', () => {
  it('warns, keeps the old budget as budget.before-import.json, then replaces it', async () => {
    const before = importInto(emptyBudget('2027-01-01', T0), madeUpImport(), T0)
    before.settings = { ...before.settings, theme: 'dark' }
    await show('settings', before)
    const onDisk = store.files.get('budget.json')
    await choose('made-up-budget.xlsx', BYTES)
    const d = dialog()!
    expect(d.querySelector('[aria-label="Replacing the budget"]')?.textContent).toContain('budget.before-import.json')
    await click(button('Import and replace', d))
    expect(dialog()).toBeNull()
    expect(store.files.get(BEFORE_IMPORT_FILE)).toBe(onDisk)
    const after = saved()
    expect(after.lines.map((l) => l.name)).toEqual(before.lines.map((l) => l.name))
    // Same names, so the same IDs (D50): anything sorted against them stays linked.
    expect(after.lines.map((l) => l.id)).toEqual(before.lines.map((l) => l.id))
    expect(after.lines[0].changed).not.toBe(before.lines[0].changed)
    expect(after.settings.theme).toBe('dark')
    // The old budget is kept first, then the new one saved.
    expect(store.writes.map((w) => w.name)).toEqual([BEFORE_IMPORT_FILE, 'budget.json'])
  })

  it("imports nothing if the old budget can't be kept", async () => {
    const before = importInto(emptyBudget('2027-01-01', T0), madeUpImport(), T0)
    await show('settings', before)
    await choose('made-up-budget.xlsx', BYTES)
    store.failNextWrite('The disk is full')
    await click(button('Import and replace', dialog()!))
    expect(dialog()?.textContent).toContain("Nothing was imported: RJPACC couldn't keep the budget as it is now in budget.before-import.json: The disk is full")
    expect(saved()).toEqual(before)
    expect(store.writes).toEqual([])
  })
})

describe('a file that isn\'t the workbook', () => {
  it('says why, changes nothing, and offers another file', async () => {
    await show('settings')
    await choose('Transactions.csv', new TextEncoder().encode('Date,Description,Credit,Debit,Balance\n'))
    const d = dialog()!
    expect(d.querySelector('[role="alert"]')?.textContent).toContain("This file isn't an Excel workbook RJPACC can read")
    expect(d.textContent).toContain('Nothing has changed.')
    expect(() => button('Import', d)).toThrow()
    expect(button('Choose another file', d)).toBeTruthy()

    // Choosing the right one from there shows its preview.
    await choose('made-up-budget.xlsx', BYTES)
    expect(dialog()?.textContent).toContain('Matches the workbook')
    expect(store.writes).toEqual([])
  })
})
