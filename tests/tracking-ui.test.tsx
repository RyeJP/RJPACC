// @vitest-environment happy-dom
// Step 6 on screen: Tracking (a month's transactions, the months, the account
// switch, search across every month, D59), typing a transaction in (D57),
// opening an imported one (D58), the ING import with its preview, importing
// again and undoing it, Settings › Accounts, Tracking starts (D56), the year
// files saved, one that isn't right refused, and a removed line's
// transactions. The made-up workbook and made-up ING exports stand in for
// Riley's; files are kept in memory; "today" is the dev copy's pretend date.
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { emptyBudget, importInto, parseBudget, serialize } from '../src/data/budget-file'
import { loadBudget } from '../src/data/load'
import { memoryStore, type MemoryStore } from '../src/data/store'
import { PRETEND_KEY } from '../src/data/today'
import { parseYear } from '../src/data/transactions-file'
import type { BudgetFile, TransactionsFile } from '../src/data/types'
import { App } from '../src/ui/App'
import type { PageId } from '../src/ui/pages'
import { fromWorkbook } from '../src/workbook/import'
import { readWorkbook } from '../src/workbook/xlsx'
import { MADE_UP_FILES, MADE_UP_ING } from './helpers/made-up'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const T0 = '2027-01-01T09:00:00.000Z'
const TODAY = '2027-02-06'
const { jan: JAN, feb: FEB } = MADE_UP_ING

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

async function show(start: PageId, budget: BudgetFile = madeUp(), files: Record<string, string> = {}) {
  store = memoryStore({ 'budget.json': serialize(budget), ...files })
  const loaded = await loadBudget(store, TODAY, T0)
  store.writes.length = 0
  await act(async () => root.render(<App start={start} store={store} loaded={loaded} saveDelay={0} />))
  await settle()
}

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 5))))
const click = async (el: Element) => {
  await act(async () => (el as HTMLElement).click())
  await settle()
}
const buttons = (within: ParentNode = host) => [...within.querySelectorAll<HTMLButtonElement>('button')]
const button = (name: string, within: ParentNode = host) => {
  const found = buttons(within).find((b) => b.textContent === name || b.getAttribute('aria-label') === name)
  if (!found) throw new Error(`no ${name} button`)
  return found
}
const dialog = () => host.querySelector<HTMLElement>('[role="dialog"]')
const budgetSaved = () => {
  const parsed = parseBudget(store.files.get('budget.json')!)
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}
const year = (y: number): TransactionsFile => {
  const text = store.files.get(`transactions-${y}.json`)
  if (!text) throw new Error(`transactions-${y}.json isn't saved`)
  const parsed = parseYear(text, y)
  if (!parsed.ok) throw new Error(parsed.problem)
  return parsed.file
}
const field = (label: string, within: ParentNode = host) => {
  const l = [...within.querySelectorAll('label')].find((x) => x.textContent === label)
  if (!l) throw new Error(`no ${label} field`)
  return within.querySelector<HTMLInputElement & HTMLSelectElement>(`#${l.htmlFor}`)!
}
function type(input: HTMLInputElement, value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    set.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
function pick(select: HTMLSelectElement, value: string) {
  act(() => {
    select.value = value
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })
}
const leave = (input: HTMLInputElement) => act(() => void input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
const rows = () => [...host.querySelectorAll('section[aria-labelledby="transactions"] tbody tr')]
const rowText = () => rows().map((r) => [...r.querySelectorAll('td')].map((c) => c.textContent))
const tiles = () => [...dialog()!.querySelectorAll('.tile')].map((t) => `${t.querySelector('.tile-figure')?.textContent} ${t.querySelector('.tile-what')?.textContent}`)

/** Chooses an ING export in the window's file chooser, as Riley would. */
async function choose(name: string, text: string) {
  const input = host.querySelector<HTMLInputElement>('[data-testid="ing-file"]')!
  Object.defineProperty(input, 'files', { value: [new File([text], name)], configurable: true })
  await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })))
  await settle()
}

/** Imports an export into ING Orange Everyday, adding the account the first time. */
async function importFile(name: string, text: string) {
  await choose(name, text)
  const add = buttons(dialog()!).find((b) => b.textContent === 'Add ING Orange Everyday')
  if (add) await click(add)
  await click(buttons(dialog()!).find((b) => b.textContent?.startsWith('Add '))!)
}

describe('Tracking, before anything is in', () => {
  it('says there are no accounts yet; typing in waits for one', async () => {
    await show('tracking')
    expect(host.textContent).toContain('No accounts yet')
    expect(button('Add a transaction').disabled).toBe(true)
    await click(button('Go to Settings'))
    expect(host.querySelector('h1')?.textContent).toBe('Settings')
  })

  it('before tracking starts, says so', async () => {
    localStorage.setItem(PRETEND_KEY, '2026-12-20')
    await show('tracking')
    await importFile('jan.csv', JAN)
    expect(host.textContent).toContain('Tracking starts 1 Jan 2027')
    expect(button('Add a transaction').disabled).toBe(true)
  })
})

describe('importing an ING export', () => {
  it('offers ING Orange Everyday, previews the counts, then adds the rows and saves them', async () => {
    await show('tracking')
    await choose('ING-export.csv', JAN)
    expect(dialog()?.textContent).toContain('ING-export.csv · 14 rows')
    expect(dialog()?.textContent).toContain("There's no account to import into yet")
    await click(button('Add ING Orange Everyday'))
    expect(budgetSaved().accounts).toMatchObject([{ name: 'ING Orange Everyday', owner: 'shared', kind: 'everyday', imported: true }])
    expect(tiles()).toEqual(['12 to add', '0 already imported', '2 before 1 Jan 2027'])
    expect(dialog()?.textContent).toContain('The latest 5 of the 12')
    expect(dialog()?.textContent).not.toContain("balances don't follow on")
    // Nothing is added until Add.
    expect(store.files.has('transactions-2027.json')).toBe(false)
    await click(button('Add 12 transactions'))
    expect(dialog()).toBeNull()
    expect(host.textContent).toContain('Added 12 transactions from ING-export.csv into ING Orange Everyday.')
    expect(year(2027).transactions).toHaveLength(12)
    expect(store.files.has('transactions-2026.json')).toBe(false)
    // It shows the month imported: January, newest first.
    expect(host.textContent).toContain('ING Orange Everyday · January 2027')
    expect(rowText()[0]).toEqual(['20 Jan', 'PRETEND CAFE - Visa Purchase - Receipt 100006', 'Not sorted', '−0.29'])
    expect(rowText().find((r) => r[1] === 'EXAMPLE CO PAYROLL')?.[3]).toBe('+2,100.00')
    expect(host.textContent).toContain('12 transactions · in +2,105.07 · out −2,860.74')
  })

  it('importing the same file again adds nothing; an overlapping one adds only its new rows', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    await choose('jan.csv', JAN)
    expect(tiles()).toEqual(['0 to add', '12 already imported', '2 before 1 Jan 2027'])
    expect(button('Nothing new to add').disabled).toBe(true)
    await click(button('Cancel'))
    await choose('feb.csv', FEB)
    expect(tiles()).toEqual(['4 to add', '4 already imported', '0 before 1 Jan 2027'])
    await click(button('Add 4 transactions'))
    expect(year(2027).transactions).toHaveLength(16)
    expect(host.textContent).toContain('February 2027')
  })

  it('undoes the latest import after asking, and the same file brings its rows back', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    await importFile('feb.csv', FEB)
    expect(host.textContent).toContain('Last import: 4 added into ING Orange Everyday on')
    await click(button('Undo this import'))
    expect(dialog()?.textContent).toContain('The 4 transactions imported on')
    await click(button('Keep it'))
    expect(year(2027).transactions).toHaveLength(16)
    await click(button('Undo this import'))
    await click(button('Undo import'))
    expect(year(2027).transactions).toHaveLength(12)
    expect(year(2027).removed).toHaveLength(4)
    expect(host.textContent).toContain('Last import: 12 added')
    await choose('feb.csv', FEB)
    expect(tiles()[0]).toBe('4 to add')
  })

  it("refuses a file that isn't ING's export, naming what's wrong, with nothing added", async () => {
    await show('tracking')
    await choose('other.csv', 'Date,Amount\n01/01/2027,5.00\n')
    expect(dialog()?.textContent).toContain("This isn't an ING transactions export")
    expect(button('Choose another file')).toBeTruthy()
    await click(button('Cancel'))
    expect(store.writes).toEqual([])
  })

  it('notes a balance that doesn\'t follow on, without refusing', async () => {
    await show('tracking')
    const lines = JAN.split('\n')
    await choose('gap.csv', [...lines.slice(0, 4), ...lines.slice(5)].join('\n'))
    await click(button('Add ING Orange Everyday'))
    expect(dialog()?.textContent).toContain("The balances don't follow on at line 4 of the file")
    expect(button('Add 11 transactions').disabled).toBe(false)
  })
})

describe('a month, the months and search', () => {
  it('moves between months, from tracking start to today, and searches every month (D59)', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    await importFile('feb.csv', FEB)
    expect(host.textContent).toContain('February 2027')
    expect(button('Next month').disabled).toBe(true)
    await click(button('Previous month'))
    expect(host.querySelector('.month-name')?.textContent).toBe('January 2027')
    expect(button('Previous month').disabled).toBe(true)
    expect(rows()).toHaveLength(13)

    type(field('Search descriptions'), 'fake streaming')
    expect(host.textContent).toContain('2 found in every month')
    expect(rowText().map((r) => r[0])).toEqual(['5 Feb 2027', '5 Jan 2027'])
    expect(button('Previous month').disabled).toBe(true)
    await click(button('Clear'))
    expect(rows()).toHaveLength(13)
  })

  it('with two accounts, switches between them; the month says which', async () => {
    const b = madeUp()
    await show('tracking', b)
    await importFile('jan.csv', JAN)
    await click(button('Settings'))
    await click(button('Add an account'))
    type(field('Name'), 'Cash wallet')
    await click(button('Add'))
    await click(button('Tracking'))
    await click(button('Previous month'))
    expect(host.textContent).toContain('All accounts · January 2027')
    await click(button('Cash wallet'))
    expect(host.textContent).toContain('Nothing in January 2027 for Cash wallet.')
    await click(button('ING Orange Everyday'))
    expect(rows()).toHaveLength(12)
  })
})

describe('typing a transaction in (D5, D57)', () => {
  async function setUp() {
    await show('tracking')
    await importFile('jan.csv', JAN)
  }

  it('adds one with what it is, saved to its year; refuses what isn\'t right first', async () => {
    await setUp()
    await click(button('Add a transaction'))
    expect(field('Date').value).toBe(TODAY)
    await click(button('Add', dialog()!))
    expect(dialog()?.textContent).toContain('A description is needed')
    expect(dialog()?.textContent).toContain('An amount is needed')
    type(field('Date'), '2026-12-31')
    type(field('Description'), 'Market stall')
    type(field('Amount'), '12.345')
    await click(button('Add', dialog()!))
    expect(dialog()?.textContent).toContain('Dollars and cents: at most two decimals')
    type(field('Amount'), '$12.50')
    await click(button('Add', dialog()!))
    expect(dialog()?.textContent).toContain('The date is before tracking starts')
    type(field('Date'), '2027-02-02')
    const line = budgetSaved().lines[0]
    pick(field('What it is'), `line:${line.id}`)
    await click(button('Add', dialog()!))
    expect(dialog()).toBeNull()
    const t = year(2027).transactions.find((x) => x.description === 'Market stall')!
    expect(t).toMatchObject({ date: '2027-02-02', cents: -1250, balanceCents: null, imported: null, kind: 'spending', line: line.id })
    expect(rowText()[0]).toEqual(['2 Feb', 'Market stall', line.name, '−12.50'])
  })

  it('money in; edited; removed after asking once more', async () => {
    await setUp()
    await click(button('Add a transaction'))
    type(field('Description'), 'Birthday money')
    type(field('Amount'), '50')
    await click(button('In'))
    pick(field('What it is'), 'irregular-income')
    await click(button('Add', dialog()!))
    expect(rowText()[0]).toEqual(['6 Feb', 'Birthday money', 'Irregular income', '+50.00'])

    await click(button('Birthday money'))
    expect(dialog()?.querySelector('h2')?.textContent).toBe('Edit transaction')
    type(field('Amount'), '60')
    await click(button('Save'))
    expect(year(2027).transactions.find((x) => x.description === 'Birthday money')?.cents).toBe(6000)

    await click(button('Birthday money'))
    await click(button('Remove'))
    await click(button('Keep it'))
    expect(dialog()).not.toBeNull()
    await click(button('Remove'))
    await click(button('Remove'))
    expect(year(2027).transactions.some((x) => x.description === 'Birthday money')).toBe(false)
    expect(year(2027).removed).toHaveLength(1)
  })

  it("an imported one shows the bank's fields fixed; only what it is changes", async () => {
    await setUp()
    await click(button('Previous month'))
    await click(button('EXAMPLE CO PAYROLL'))
    expect(dialog()?.querySelector('h2')?.textContent).toBe('Imported transaction')
    expect(dialog()?.textContent).toContain('+2,100.00')
    expect(dialog()?.querySelector('#tx-amount')).toBeNull()
    expect(buttons(dialog()!).some((b) => b.textContent === 'Remove')).toBe(false)
    pick(field('What it is'), 'income')
    await click(button('Save'))
    expect(rowText().find((r) => r[1] === 'EXAMPLE CO PAYROLL')?.[2]).toBe('Pay')
    expect(year(2027).transactions.find((x) => x.description === 'EXAMPLE CO PAYROLL')).toMatchObject({ kind: 'income', cents: 210000 })
  })
})

describe('Settings › Accounts', () => {
  it('lists, adds and edits accounts; one with transactions can\'t be removed', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    await click(button('Settings'))
    const accounts = host.querySelector('section[aria-labelledby="accounts"]')!
    expect([...accounts.querySelectorAll('tbody tr')].map((r) => r.textContent)).toEqual(['ING Orange EverydaySharedEverydayImported from CSV'])

    await click(button('Add an account'))
    type(field('Name'), 'ing orange everyday')
    await click(button('Add'))
    expect(dialog()?.textContent).toContain("There's already an account called ing orange everyday")
    type(field('Name'), 'Savings')
    pick(field('Kind'), 'savings')
    await click(button('Add'))
    expect(budgetSaved().accounts.map((a) => [a.name, a.kind, a.imported])).toEqual([
      ['ING Orange Everyday', 'everyday', true],
      ['Savings', 'savings', false],
    ])

    await click(button('ING Orange Everyday'))
    await click(button('Remove account'))
    expect(dialog()?.textContent).toContain("ING Orange Everyday has 12 transactions, so it can't be removed")
    await click(button('OK'))
    await click(button('Cancel'))
    await click(button('Savings'))
    await click(button('Remove account'))
    await click(button('Remove'))
    expect(budgetSaved().accounts.map((a) => a.name)).toEqual(['ING Orange Everyday'])
    expect(budgetSaved().removed.at(-1)).toMatchObject({ list: 'accounts' })
  })
})

describe('Tracking starts (D56)', () => {
  it('moved later hides what\'s before it, kept; moved back opens that year and shows it', async () => {
    await show('tracking')
    await importFile('jan.csv', JAN)
    await click(button('Settings'))
    const start = field('Tracking starts')
    type(start, '2027-01-10')
    leave(start)
    await settle()
    expect(budgetSaved().settings.trackingStart).toBe('2027-01-10')
    expect(host.textContent).toContain('7 transactions before 10 Jan 2027 are kept, but not shown or counted.')
    await click(button('Tracking'))
    await click(button('Previous month'))
    expect(rows()).toHaveLength(5)
    expect(year(2027).transactions).toHaveLength(12)

    await click(button('Settings'))
    type(field('Tracking starts'), '2026-12-01')
    leave(field('Tracking starts'))
    await settle()
    await click(button('Tracking'))
    await importFile('jan.csv', JAN)
    expect(year(2026).transactions.map((t) => t.date)).toEqual(['2026-12-28', '2026-12-30'])
    expect(host.textContent).toContain('Added 2 transactions')
  })
})

describe("a year that isn't right", () => {
  it('is said at the top, never saved over; other changes to it are refused', async () => {
    const broken = '{"format":1,"year":2027,"transactions":[{"id":1}]}'
    await show('tracking', (() => {
      const b = madeUp()
      return { ...b, accounts: [{ id: 'acc1', changed: T0, name: 'Cash', owner: 'shared', kind: 'everyday', imported: false }] }
    })(), { 'transactions-2027.json': broken })
    expect(host.textContent).toContain("RJPACC can't read transactions-2027.json")
    await click(button('Add a transaction'))
    type(field('Description'), 'Coffee')
    type(field('Amount'), '4')
    await click(button('Add', dialog()!))
    expect(host.textContent).toContain("That change wasn't made: transactions-2027.json isn't open.")
    expect(store.files.get('transactions-2027.json')).toBe(broken)
  })
})

describe('removing a budget line with transactions sorted to it', () => {
  it('says how many, and puts them back to Not sorted', async () => {
    const b = madeUp()
    await show('tracking', b)
    await importFile('jan.csv', JAN)
    const line = b.lines[0]
    await click(button('Previous month'))
    for (const name of ['EXAMPLE CO PAYROLL', 'PRETEND POWER CO - BPAY']) {
      await click(button(name))
      pick(field('What it is'), `line:${line.id}`)
      await click(button('Save'))
    }
    await click(button('Budget'))
    await click(button(line.name))
    await click(button('Remove line'))
    expect(dialog()?.textContent).toContain('The 2 transactions sorted to it go back to Not sorted, or to another sorting rule that matches.')
    await click(button('Remove'))
    expect(budgetSaved().lines.some((l) => l.id === line.id)).toBe(false)
    expect(year(2027).transactions.filter((t) => t.line === line.id)).toEqual([])
    // 10 of the 12 Not sorted: the fee and its rebate are paired (step 7, D64).
    expect(year(2027).transactions.filter((t) => t.kind === 'unsorted')).toHaveLength(10)
    expect(year(2027).transactions.filter((t) => t.sortedBy === 'pair')).toHaveLength(2)
  })
})

describe('what belongs to a line or an account, in every year (review)', () => {
  /** A year's file for a line, made up: one transaction sorted to it, in an account. */
  const yearWith = (y: number, account: string, line: string | null) =>
    JSON.stringify({
      format: 1,
      year: y,
      transactions: [
        { id: `t${y}`, changed: T0, date: `${y}-03-01`, description: 'MADE-UP SHOP', cents: -1000, account, balanceCents: null, imported: null, kind: line ? 'spending' : 'unsorted', line },
      ],
      removed: [],
    })
  const withAccount = (b: BudgetFile): BudgetFile => ({ ...b, accounts: [{ id: 'acc1', changed: T0, name: 'Cash', owner: 'shared', kind: 'everyday', imported: false }] })

  it('a year before tracking starts is opened too: its transactions still count, hidden', async () => {
    const b = withAccount(madeUp())
    const line = b.lines[0]
    await show('budget', { ...b, settings: { ...b.settings, trackingStart: '2027-01-01' } }, { 'transactions-2025.json': yearWith(2025, 'acc1', line.id) })
    await click(button(line.name))
    await click(button('Remove line'))
    expect(dialog()?.textContent).toContain('The 1 transaction sorted to it go back to Not sorted, or to another sorting rule that matches.')
    await click(button('Remove'))
    expect(year(2025).transactions[0]).toMatchObject({ kind: 'unsorted', line: null })
    await click(button('Settings'))
    expect(host.textContent).toContain('1 transaction before 1 Jan 2027 is kept, but not shown or counted.')
    await click(button('Cash'))
    await click(button('Remove account'))
    expect(dialog()?.textContent).toContain("Cash has 1 transaction, so it can't be removed")
  })

  it("while a year can't be read, a line or account isn't removed", async () => {
    const b = withAccount(madeUp())
    const line = b.lines[0]
    await show('budget', b, { 'transactions-2027.json': '{"format":1' })
    await click(button(line.name))
    await click(button('Remove line'))
    await click(button('Remove'))
    expect(host.textContent).toContain("That line wasn't removed: transactions-2027.json can't be read")
    expect(budgetSaved().lines.some((l) => l.id === line.id)).toBe(true)
    await click(button('Settings'))
    await click(button('Cash'))
    await click(button('Remove account'))
    await click(button('Remove'))
    expect(host.textContent).toContain("That account wasn't removed: transactions-2027.json can't be read")
    expect(budgetSaved().accounts).toHaveLength(1)
  })

  it("importing the workbook again: a line it replaces gives its transactions back to Not sorted", async () => {
    const b = withAccount(madeUp())
    const line = b.lines[0]
    // The line was renamed in RJPACC, so the workbook's import replaces it (D50).
    const renamed = { ...b, lines: b.lines.map((l) => (l.id === line.id ? { ...l, name: 'Renamed in RJPACC' } : l)) }
    await show('settings', renamed, { 'transactions-2027.json': yearWith(2027, 'acc1', line.id) })
    const input = host.querySelector<HTMLInputElement>('[data-testid="workbook-file"]')!
    Object.defineProperty(input, 'files', { value: [new File([new Uint8Array(readFileSync(MADE_UP_FILES.base))], 'made-up-budget.xlsx')], configurable: true })
    await act(async () => void input.dispatchEvent(new Event('change', { bubbles: true })))
    await settle()
    await click(button('Import and replace'))
    expect(budgetSaved().lines.some((l) => l.id === line.id)).toBe(false)
    expect(year(2027).transactions[0]).toMatchObject({ kind: 'unsorted', line: null })
  })

  it('a transaction whose line has gone says so, rather than showing another', async () => {
    await show('tracking', withAccount(madeUp()), { 'transactions-2027.json': yearWith(2027, 'acc1', 'line-gone') })
    await click(button('Next month'))
    expect(rows()[0].textContent).toContain('A removed line')
    await click(button('MADE-UP SHOP'))
    const what = field('What it is')
    expect(what.selectedOptions[0].textContent).toBe('A removed line: choose another')
  })

  it("Add ING Orange Everyday makes a typed-in account of that name the imported one, not a second", async () => {
    const b = madeUp()
    await show('tracking', { ...b, accounts: [{ id: 'acc1', changed: T0, name: 'ING Orange Everyday', owner: 'shared', kind: 'everyday', imported: false }] })
    await choose('jan.csv', JAN)
    await click(button('Add ING Orange Everyday'))
    expect(budgetSaved().accounts).toMatchObject([{ id: 'acc1', imported: true }])
  })
})
